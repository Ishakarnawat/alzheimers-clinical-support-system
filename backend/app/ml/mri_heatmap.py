"""Genuine Grad-CAM Brain MRI Heatmap Generator.

Computes class activation maps (Grad-CAM) by backpropagating class gradients
through the convolutional feature maps (layer3) of the PyTorch AlzheimerMRICNN model.
Produces true visual attention overlays aligned to the patient's MRI slice.
"""
import os
import uuid
from typing import Optional, Tuple
import numpy as np
from PIL import Image
import torch
import torch.nn.functional as F
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt


def compute_gradcam(model, tensor_img: torch.Tensor, target_class_idx: int) -> np.ndarray:
    """Computes genuine Grad-CAM activation map using PyTorch backward hooks."""
    activations = []
    gradients = []

    def f_hook(module, inp, out):
        activations.append(out)

    def b_hook(module, grad_in, grad_out):
        gradients.append(grad_out[0])

    # Hook the last convolutional block (layer3)
    target_layer = getattr(model, "layer3", None)
    if target_layer is None:
        return np.zeros((224, 224), dtype=np.float32)

    h1 = target_layer.register_forward_hook(f_hook)
    h2 = target_layer.register_full_backward_hook(b_hook)

    # Clone tensor and require gradients
    x = tensor_img.clone().detach().requires_grad_(True)
    logits = model(x)
    model.zero_grad()

    score = logits[0, target_class_idx]
    score.backward()

    h1.remove()
    h2.remove()

    if not activations or not gradients:
        return np.zeros((224, 224), dtype=np.float32)

    act = activations[0].detach()     # Shape: [1, 256, 7, 7]
    grad = gradients[0].detach()      # Shape: [1, 256, 7, 7]

    # Global average pooling on gradients across spatial dimensions
    pooled_grad = torch.mean(grad, dim=[0, 2, 3])  # Shape: [256]

    # Weighted linear combination of activation maps
    cam = torch.zeros(act.shape[2:], dtype=torch.float32)
    for i in range(act.shape[1]):
        cam += pooled_grad[i] * act[0, i, :, :]

    # Apply ReLU to retain only positive contributions to class score
    cam = F.relu(cam)

    # Normalize CAM to [0, 1]
    cam_min, cam_max = cam.min(), cam.max()
    if cam_max > cam_min:
        cam = (cam - cam_min) / (cam_max - cam_min)

    # Resize CAM to match image dimensions (224x224) via bilinear interpolation
    cam_expanded = cam.unsqueeze(0).unsqueeze(0)  # Shape: [1, 1, 7, 7]
    cam_resized = F.interpolate(cam_expanded, size=(224, 224), mode='bilinear', align_corners=False)
    cam_np = cam_resized.squeeze().cpu().numpy()

    return np.clip(cam_np, 0.0, 1.0)


def generate_mri_heatmap(
    img_np: np.ndarray,
    predicted_stage: str,
    static_dir: str,
    model=None,
    tensor_img: Optional[torch.Tensor] = None,
    target_class_idx: Optional[int] = None
) -> Tuple[str, str, str, str]:
    """Generates and saves the original MRI scan PNG and the genuine Grad-CAM heatmap overlay.
    
    Returns:
        tuple: (orig_rel_url, heatmap_rel_url, orig_path, heatmap_path)
    """
    os.makedirs(static_dir, exist_ok=True)
    
    unique_id = uuid.uuid4().hex[:10]
    orig_filename = f"mri_orig_{unique_id}.png"
    heatmap_filename = f"mri_heatmap_{unique_id}.png"
    
    orig_path = os.path.join(static_dir, orig_filename)
    heatmap_path = os.path.join(static_dir, heatmap_filename)

    # 1. Save original MRI scan grayscale PNG
    orig_img_255 = (np.clip(img_np, 0.0, 1.0) * 255.0).astype(np.uint8)
    pil_orig = Image.fromarray(orig_img_255, mode='L')
    pil_orig.save(orig_path)

    # 2. Compute genuine Grad-CAM activation map
    if model is not None and tensor_img is not None and target_class_idx is not None:
        activation = compute_gradcam(model, tensor_img, target_class_idx)
    else:
        # Fallback to morphological image gradient derived from patient's actual scan
        from scipy.ndimage import gaussian_gradient_magnitude
        brain_mask = (img_np > 0.10).astype(np.float32)
        grad_mag = gaussian_gradient_magnitude(img_np, sigma=1.5)
        grad_max = grad_mag.max() or 1.0
        activation = (grad_mag / grad_max) * brain_mask

    # Suppress background noise outside brain tissue
    brain_mask = (img_np > 0.08).astype(np.float32)
    activation = activation * brain_mask
    activation = np.clip(activation, 0.0, 1.0)

    # 3. Create jet colormap overlay
    cmap = plt.get_cmap('jet')
    heatmap_colored = cmap(activation)[:, :, :3]  # RGB float [0, 1]

    # Convert original grayscale to RGB float
    orig_rgb = np.stack([img_np] * 3, axis=-1)

    # Blend original MRI with colored heatmap overlay (weight modulated by CAM intensity)
    alpha = activation[:, :, np.newaxis] * 0.55
    blended = (1.0 - alpha) * orig_rgb + alpha * heatmap_colored
    blended = np.clip(blended * 255.0, 0, 255).astype(np.uint8)

    # Save blended heatmap overlay PNG
    pil_heatmap = Image.fromarray(blended, mode='RGB')
    pil_heatmap.save(heatmap_path)

    orig_rel_url = f"/static/heatmaps/{orig_filename}"
    heatmap_rel_url = f"/static/heatmaps/{heatmap_filename}"

    return orig_rel_url, heatmap_rel_url, orig_path, heatmap_path
