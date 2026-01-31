import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';

export default function PassengerLayout() {
    const location = useLocation();
    const { signOut } = useAuthStore();

    const isActive = (path: string) => location.pathname === path;

    return (
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
            {/* Main Content Area */}
            <main style={{ flex: 1, paddingBottom: '80px' }}> {/* Padding for bottom nav */}
                <Outlet />
            </main>

            {/* Bottom Navigation Bar - Mobile First */}
            <nav style={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                background: 'var(--md-sys-color-surface)',
                borderTop: '1px solid var(--md-sys-color-outline-variant)',
                padding: '0.5rem 1rem',
                display: 'flex',
                justifyContent: 'space-around',
                alignItems: 'center',
                zIndex: 100,
                boxShadow: '0 -4px 20px rgba(0,0,0,0.05)'
            }}>
                <Link to="/" style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textDecoration: 'none',
                    color: isActive('/') ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-on-surface-variant)',
                    gap: '4px'
                }}>
                    <div style={{
                        background: isActive('/') ? 'var(--md-sys-color-primary-container)' : 'transparent',
                        padding: '4px 20px',
                        borderRadius: '20px',
                        transition: 'all 0.2s'
                    }}>
                        <span style={{ fontSize: '1.25rem' }}>🏠</span>
                    </div>
                </Link>

                <Link to="/tickets" style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textDecoration: 'none',
                    color: isActive('/tickets') ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-on-surface-variant)',
                    gap: '4px'
                }}>
                    <div style={{
                        background: isActive('/tickets') ? 'var(--md-sys-color-primary-container)' : 'transparent',
                        padding: '4px 20px',
                        borderRadius: '20px',
                        transition: 'all 0.2s'
                    }}>
                        <span style={{ fontSize: '1.25rem' }}>🎫</span>
                    </div>
                </Link>

                <button onClick={signOut} style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--md-sys-color-error)',
                    gap: '4px'
                }}>
                    <div style={{ padding: '4px 10px' }}>
                        <span style={{ fontSize: '1.25rem' }}>👋</span>
                    </div>
                </button>
            </nav>
        </div>
    );
}
