import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Users } from 'lucide-react';
import Navbar from '../components/Navbar';
import { adminApi } from '../services/api';
import { useApp } from '../context/AppContext';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user } = useApp();
  
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || user.role !== 'admin') {
        navigate('/');
        return;
    }
    adminApi.getUsers()
        .then(res => setUsers(res.data || []))
        .catch(console.error)
        .finally(() => setLoading(false));
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-[#141414] page-enter text-white">
      <Navbar />
      <div className="pt-24 px-4 md:px-10 max-w-7xl mx-auto pb-16">
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => navigate(-1)} className="text-white/50 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
        </div>

        <div className="grid grid-cols-1 gap-8">
            {/* Users Section */}
            <div className="bg-black/60 p-6 rounded-xl border border-white/10">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><Users size={20}/> Registered Users</h2>
                {loading ? <p>Loading users...</p> : (
                    <div className="space-y-3">
                        {users.map(u => (
                            <div key={u.id} className="flex justify-between items-center p-3 bg-white/5 rounded">
                                <div>
                                    <p className="font-semibold">{u.name}</p>
                                    <p className="text-xs text-white/50">{u.email}</p>
                                </div>
                                <span className={`text-xs px-2 py-1 rounded ${u.role === 'admin' ? 'bg-[#E50914]' : 'bg-white/20'}`}>{u.role}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
}
