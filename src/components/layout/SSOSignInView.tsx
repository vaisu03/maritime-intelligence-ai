import React, { useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useMaritime } from '@/src/context/MaritimeContext';
import { getRoleDescription } from '@/src/services/rbacService';

export const SSOSignInView: React.FC = () => {
  const { state, signInAsUser } = useMaritime();
  const [selectedUserId, setSelectedUserId] = useState<string>(state.users[0]?.id ?? 'USR-001');
  const activeUsers = state.users.filter((u) => u.status === 'Active');
  const selectedUser = activeUsers.find((u) => u.id === selectedUserId) ?? activeUsers[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUser) {
      signInAsUser(selectedUser.id);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F7F7] px-4 py-12">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#D9E6E5] bg-white shadow-sm">
        <div className="relative h-32 w-full overflow-hidden bg-[#063F40]">
          <img
            src="/src/assets/images/ocean_aerial_vessel_hero_1795792714084.jpg"
            alt="Aerial view of cargo vessel on turquoise ocean"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#063F40] via-[#063F40]/50 to-transparent" />
          <div className="absolute bottom-4 left-6 right-6 text-white">
            <h1 className="text-lg font-bold tracking-tight text-white">Oceanic Maritime Intelligence</h1>
            <p className="text-xs text-[#E8F4F2]">Enterprise Single Sign-On · Synthetic MVP Environment</p>
          </div>
        </div>

        <div className="p-7">
          <h2 className="text-base font-semibold text-[#102F3B]">Select Enterprise SSO Profile</h2>
          <p className="mt-1 text-xs text-[#4A6873]">
            Choose an organization persona to preview role-based access control across financial, fleet tracking, cargo, and governance modules.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="space-y-2.5">
              {activeUsers.map((user) => {
                const isSelected = user.id === selectedUser?.id;
                return (
                  <label
                    key={user.id}
                    className={`flex cursor-pointer items-start justify-between rounded-xl border p-3.5 transition-colors ${
                      isSelected
                        ? 'border-[#087F83] bg-[#E8F4F2]/75'
                        : 'border-[#D9E6E5] bg-white hover:border-[#20B9B0] hover:bg-[#F3F7F7]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="ssoUser"
                        value={user.id}
                        checked={isSelected}
                        onChange={() => setSelectedUserId(user.id)}
                        className="mt-1 h-4 w-4 accent-[#087F83]"
                      />
                      <div>
                        <div className="text-sm font-semibold text-[#102F3B]">{user.name}</div>
                        <div className="text-xs text-[#087F83]">
                          {user.role} · {user.department}
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-[#4A6873]">
                          {user.email} · {user.ssoProvider}
                        </div>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            {selectedUser && (
              <div className="rounded-xl border border-[#D9E6E5] bg-[#E8F4F2]/50 p-3.5 text-xs text-[#4A6873]">
                <div className="flex items-center gap-1.5 font-semibold text-[#063F40]">
                  <ShieldCheck className="h-4 w-4 text-[#16A085]" />
                  <span>{selectedUser.role} Permissions Scope</span>
                </div>
                <p className="mt-1 leading-relaxed">{getRoleDescription(selectedUser.role)}</p>
              </div>
            )}

            <button
              type="submit"
              className="ocean-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium"
            >
              <span>Continue with Enterprise SSO</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#4A6873]">
            Production builds integrate with Firebase Authentication &amp; SAML/OIDC providers. No production credentials are stored in this preview.
          </p>
        </div>
      </div>
    </div>
  );
};
