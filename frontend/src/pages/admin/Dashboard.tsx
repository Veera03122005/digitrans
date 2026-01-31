import { useEffect, useState } from 'react'
import api from '@/lib/api'
import LoadingSpinner from '@/components/LoadingSpinner'
import { Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DashboardStats {
    totalUsers: number
    totalBuses: number
    totalRoutes: number
    activeTrips: number
    revenue: number
}

interface Bus {
    _id: string
    registrationNumber: string
    model: string
    engineHours?: number
    fuelLevel?: number
    status: string
}

interface Analytics {
    revenueByRoute: { _id: string, revenue: number }[]
    stopsUsage: { _id: string, count: number }[]
}

export default function AdminDashboard() {
    const [stats, setStats] = useState<DashboardStats | null>(null)
    const [buses, setBuses] = useState<Bus[]>([])
    const [analytics, setAnalytics] = useState<Analytics | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [statsRes, busesRes, analyticsRes] = await Promise.all([
                    api.get('/admin/stats'),
                    api.get('/admin/buses'),
                    api.get('/admin/analytics')
                ]);

                setStats(statsRes.data.stats)
                setBuses(busesRes.data)
                setAnalytics(analyticsRes.data)
            } catch (error) {
                console.error('Error fetching admin data:', error)
            } finally {
                setLoading(false)
            }
        }

        fetchData()
    }, [])

    if (loading) return <LoadingSpinner />

    // Predictive Maintenance Logic
    const maintenanceBuses = buses.filter(bus =>
        (bus.engineHours && bus.engineHours > 500) ||
        (bus.fuelLevel && bus.fuelLevel < 15)
    );

    return (
        <div className="container" style={{ paddingTop: 'var(--spacing-xl)' }}>
            <h1 className="mb-4 text-2xl font-bold">🔐 Admin Dashboard</h1>

            {/* Key Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="card p-6 text-center">
                    <h3 className="text-gray-500 text-sm uppercase">Total Passengers</h3>
                    <p className="text-4xl font-bold text-primary my-2">{stats?.totalUsers || 0}</p>
                </div>
                <div className="card p-6 text-center">
                    <h3 className="text-gray-500 text-sm uppercase">Active Trips</h3>
                    <p className="text-4xl font-bold text-green-500 my-2">{stats?.activeTrips || 0}</p>
                </div>
                <div className="card p-6 text-center">
                    <h3 className="text-gray-500 text-sm uppercase">Total Buses</h3>
                    <p className="text-4xl font-bold text-blue-500 my-2">{stats?.totalBuses || 0}</p>
                </div>
                <div className="card p-6 text-center">
                    <h3 className="text-gray-500 text-sm uppercase">Revenue</h3>
                    <p className="text-4xl font-bold text-purple-500 my-2">₹{stats?.revenue || 0}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* Revenue Chart */}
                <div className="card p-6">
                    <h2 className="text-xl font-bold mb-4">Revenue per Route</h2>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={analytics?.revenueByRoute || []}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="_id" />
                                <YAxis />
                                <Tooltip />
                                <Legend />
                                <Bar dataKey="revenue" fill="#8884d8" name="Revenue (₹)" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Maintenance Alerts (Digital Twin/Predictive) */}
                <div className="card p-6">
                    <h2 className="text-xl font-bold mb-4">⚠️ Maintenance Alerts</h2>
                    {maintenanceBuses.length === 0 ? (
                        <div className="text-green-500">All buses are in good condition.</div>
                    ) : (
                        <div className="space-y-3 max-h-64 overflow-y-auto">
                            {maintenanceBuses.map(bus => (
                                <div key={bus._id} className="p-3 border rounded bg-red-50 flex justify-between items-center">
                                    <div>
                                        <div className="font-bold">{bus.registrationNumber} ({bus.model})</div>
                                        <div className="text-xs text-red-600">
                                            {bus.engineHours! > 500 && `High Engine Hours: ${bus.engineHours}h `}
                                            {bus.fuelLevel! < 15 && `Low Fuel: ${bus.fuelLevel}%`}
                                        </div>
                                    </div>
                                    <Link to={`/admin/buses`} className="btn btn-sm btn-outline">Inspect</Link>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* High Demand Stops */}
                <div className="card p-6">
                    <h2 className="text-xl font-bold mb-4">High Demand Stops</h2>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={analytics?.stopsUsage || []} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis type="number" />
                                <YAxis dataKey="_id" type="category" width={100} />
                                <Tooltip />
                                <Bar dataKey="count" fill="#82ca9d" name="Bookings" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Quick Actions */}
                <div className="card p-6">
                    <h2 className="text-xl font-bold mb-4">⚡ Quick Actions</h2>
                    <div className="grid grid-cols-2 gap-4">
                        <Link to="/admin/trips" className="btn btn-outline text-center p-4">Manage Trips</Link>
                        <Link to="/admin/buses" className="btn btn-outline text-center p-4">Manage Buses</Link>
                        <Link to="/admin/routes" className="btn btn-outline text-center p-4">Manage Routes</Link>
                        <Link to="/admin/users" className="btn btn-outline text-center p-4">Manage Users</Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
