import { createContext, useContext, useState, useEffect } from 'react'
import { login as apiLogin, registerDoctor as apiRegisterDoctor, getCurrentUser } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('user')
    const token = localStorage.getItem('token')
    if (!token || token === 'undefined' || token === 'null') {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      return null
    }
    return raw ? JSON.parse(raw) : null
  })

  // Validate session on load
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token && token !== 'undefined' && token !== 'null') {
      getCurrentUser()
        .then((userData) => {
          const u = {
            username: userData.username,
            role: userData.role,
            full_name: userData.full_name || userData.username,
            doctor_id: userData.doctor_id || '',
            department: userData.department || 'Neurology',
          }
          localStorage.setItem('user', JSON.stringify(u))
          setUser(u)
        })
        .catch(() => {
          // Token is invalid or expired
          signOut()
        })
    }

    function onAuthExpired() {
      signOut()
    }

    window.addEventListener('auth-expired', onAuthExpired)
    return () => window.removeEventListener('auth-expired', onAuthExpired)
  }, [])

  async function signIn(username, password) {
    const data = await apiLogin(username, password)
    localStorage.setItem('token', data.access_token)
    const u = {
      username: data.username,
      role: data.role,
      full_name: data.full_name || data.username,
      doctor_id: data.doctor_id || '',
      department: data.department || 'Neurology',
    }
    localStorage.setItem('user', JSON.stringify(u))
    setUser(u)
    return u
  }

  async function signUpDoctor(doctorPayload) {
    const data = await apiRegisterDoctor(doctorPayload)
    localStorage.setItem('token', data.access_token)
    const u = {
      username: data.username,
      role: data.role,
      full_name: data.full_name || data.username,
      doctor_id: data.doctor_id || '',
      department: data.department || 'Neurology',
    }
    localStorage.setItem('user', JSON.stringify(u))
    setUser(u)
    return u
  }

  function signOut() {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, signIn, signUpDoctor, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
