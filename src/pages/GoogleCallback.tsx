import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getRoleHomePath, useAuth } from '../context/AuthContext';

const GoogleCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { completeGoogleLogin } = useAuth();
  const started = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const oauthError = searchParams.get('error');
    if (oauthError) {
      setError(oauthError);
      return;
    }

    completeGoogleLogin().then(result => {
      if (!result.success) {
        setError(result.message);
        return;
      }

      const currentUser = JSON.parse(localStorage.getItem('triportal_user') || 'null');
      if (currentUser?.role) navigate(getRoleHomePath(currentUser.role), { replace: true });
      else setError('Google sign-in completed without a valid account.');
    });
  }, [completeGoogleLogin, navigate, searchParams]);

  if (!error) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center">
        <div className="text-[#1a2e4a] font-semibold">Completing Google sign-in...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-xl p-8 text-center">
        <h1 className="text-[#1a2e4a] font-bold text-xl mb-3">Google sign-in failed</h1>
        <p className="text-gray-600 text-sm mb-6">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/login', { replace: true })}
          className="w-full bg-[#1a2e4a] hover:bg-[#243d60] text-white py-2.5 rounded-lg font-semibold text-sm"
        >
          Back to Login
        </button>
      </div>
    </div>
  );
};

export default GoogleCallback;
