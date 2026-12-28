import { useState, type FormEvent } from 'react';
import { Lock, Play, ShieldCheck } from 'lucide-react';
import { useShakti } from '../context/ShaktiContext';
import { isCloudConfigured } from '../lib/cloud';
import { isDemoLogin } from '../lib/demoLogin';

interface StaffAuthGateProps {
  areaLabel: string;
  description: string;
}

export function StaffAuthGate({ areaLabel, description }: StaffAuthGateProps) {
  const { user, signInWithGoogle, signOutUser, authError, setDemoPreviewMode, staffRole } =
    useShakti();

  const [demoId, setDemoId] = useState('');
  const [demoPassword, setDemoPassword] = useState('');
  const [demoError, setDemoError] = useState(false);

  const openDemo = (e: FormEvent) => {
    e.preventDefault();
    if (isDemoLogin(demoId, demoPassword)) setDemoPreviewMode(true);
    else setDemoError(true);
  };

  const isUnauthorizedAccount = Boolean(user && !staffRole);

  return (
    <div className="min-h-[calc(100vh-40px)] bg-cream-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-cream-300 rounded-2xl p-8">
        <div className="w-12 h-12 rounded-xl bg-charcoal-900 text-cream-50 flex items-center justify-center mb-5">
          <Lock className="w-5 h-5" />
        </div>
        <p className="text-xs font-medium text-saffron-600 mb-1.5">
          Staff only
        </p>
        <h1 className="font-display text-3xl font-semibold text-charcoal-900 mb-2">
          {areaLabel}
        </h1>
        <p className="text-sm text-charcoal-600 leading-relaxed mb-6">{description}</p>

        {isUnauthorizedAccount && (
          <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
            <p className="font-semibold">Account lacks staff access</p>
            <p>
              Signed in as <span className="font-mono">{user?.email}</span>. Ask the owner to add this
              account.
            </p>
          </div>
        )}

        {authError && (
          <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {authError}
          </div>
        )}

        <div className="space-y-3">
          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full py-3 px-4 rounded-lg border border-charcoal-900 text-charcoal-900 text-sm font-semibold hover:bg-cream-200 transition-colors cursor-pointer"
            >
              Sign out &amp; switch Google account
            </button>
          ) : isCloudConfigured ? (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-3 px-4 rounded-lg bg-charcoal-900 text-cream-50 text-sm font-semibold hover:bg-charcoal-800 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-saffron-500" />
              Sign in with Google
            </button>
          ) : null}

          {isCloudConfigured && (
            <div className="relative py-2 flex items-center">
              <div className="flex-1 border-t border-cream-200" />
              <span className="px-3 text-[11px] text-charcoal-400">or use the demo login</span>
              <div className="flex-1 border-t border-cream-200" />
            </div>
          )}

          <form onSubmit={openDemo} className="space-y-3">
            <label className="block text-sm font-medium text-charcoal-800">
              Demo ID
              <input
                type="text"
                value={demoId}
                onChange={(e) => setDemoId(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                className="mt-1 w-full px-3.5 h-12 text-base rounded-lg border border-cream-300 bg-white focus:outline-none focus:border-saffron-500"
              />
            </label>
            <label className="block text-sm font-medium text-charcoal-800">
              Password
              <input
                type="password"
                value={demoPassword}
                onChange={(e) => setDemoPassword(e.target.value)}
                autoComplete="off"
                required
                className="mt-1 w-full px-3.5 h-12 text-base rounded-lg border border-cream-300 bg-white focus:outline-none focus:border-saffron-500"
              />
            </label>
            {demoError && (
              <p role="alert" className="text-sm text-red-700">
                That ID and password don’t match. Check both and try again.
              </p>
            )}
            <button type="submit" className="btn-flame w-full">
              <Play className="w-4 h-4" />
              Open the demo
            </button>
          </form>
          <p className="text-xs text-charcoal-500 text-center">The demo shows sample data only.</p>
        </div>
      </div>
    </div>
  );
}
