import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '../services/api';
import { useApp } from '../context/AppContext';

export default function RegisterPage() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    
    const { login } = useApp();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await authApi.register(name, email, password);
            if (res.success) {
                // Auto login after register
                await login(email, password);
                navigate('/');
            }
        } catch (err) {
            setError(err.message || 'Registration failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#141414] px-4 pt-16">
            <div className="w-full max-w-md bg-black/80 p-8 rounded-lg border border-white/10">
                <h2 className="text-3xl font-bold text-white mb-6">Sign Up</h2>
                {error && <div className="bg-[#E50914] text-white p-3 rounded mb-4 text-sm">{error}</div>}
                
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <input
                            type="text"
                            placeholder="Full Name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full p-3 bg-[#333] text-white rounded outline-none focus:bg-[#444] transition-colors"
                            required
                        />
                    </div>
                    <div>
                        <input
                            type="email"
                            placeholder="Email Address"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full p-3 bg-[#333] text-white rounded outline-none focus:bg-[#444] transition-colors"
                            required
                        />
                    </div>
                    <div>
                        <input
                            type="password"
                            placeholder="Password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full p-3 bg-[#333] text-white rounded outline-none focus:bg-[#444] transition-colors"
                            required
                            minLength={6}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-[#E50914] text-white p-3 rounded font-bold mt-4 hover:bg-[#f6121d] transition-colors disabled:opacity-50"
                    >
                        {loading ? 'Creating Account...' : 'Sign Up'}
                    </button>
                </form>
                
                <div className="mt-8 text-white/60 text-sm">
                    Already have an account? <Link to="/login" className="text-white hover:underline">Sign in.</Link>
                </div>
            </div>
        </div>
    );
}
