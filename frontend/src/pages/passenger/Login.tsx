import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api from '@/lib/api'
import { useAuthStore } from '@/store/authStore'

export default function PassengerLogin() {
    const navigate = useNavigate()
    const login = useAuthStore((state) => state.login)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            const response = await api.post('/auth/login', {
                email,
                password,
            })

            const { user, token } = response.data

            // Check if user is a passenger
            if (user.role !== 'passenger') {
                throw new Error('Access denied. This login is for passengers only.')
            }

            // Update auth store
            login(user, token)

            navigate('/')
        } catch (err: any) {
            console.error('Login error:', err)
            setError(err.response?.data?.error || err.message || 'Failed to sign in')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'var(--md-sys-color-surface-container)' }}>
            <div className="card" style={{ maxWidth: '400px', width: '100%', padding: '2.5rem' }}>
                <div className="text-center mb-8">
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🚌</div>
                    <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>Welcome Back</h1>
                    <p style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Sign in to continue to Twin Travels</p>
                </div>

                {error && (
                    <div style={{
                        background: 'var(--md-sys-color-error-container)',
                        color: 'var(--md-sys-color-on-error-container)',
                        padding: '1rem',
                        borderRadius: '8px',
                        marginBottom: '1.5rem',
                        fontSize: '0.875rem'
                    }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleLogin}>
                    <div className="form-group">
                        <label className="form-label">Email Address</label>
                        <input
                            type="email"
                            className="form-input"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input
                            type="password"
                            className="form-input"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary"
                        style={{ width: '100%', marginBottom: '1.5rem' }}
                        disabled={loading}
                    >
                        {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>

                <div className="text-center">
                    <p style={{ color: 'var(--md-sys-color-on-surface-variant)', fontSize: '0.875rem' }}>
                        Don't have an account?{' '}
                        <Link to="/register" style={{ color: 'var(--md-sys-color-primary)', fontWeight: 600, textDecoration: 'none' }}>
                            Register here
                        </Link>
                    </p>
                </div>

                <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--md-sys-color-outline-variant)' }}>
                    <div className="flex gap-2 justify-center">
                        <Link to="/conductor/login" style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)', textDecoration: 'none' }}>
                            Conductor Login
                        </Link>
                        <span style={{ color: 'var(--md-sys-color-outline)' }}>•</span>
                        <Link to="/admin/login" style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)', textDecoration: 'none' }}>
                            Admin Login
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
