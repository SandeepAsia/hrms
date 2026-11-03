import { FormEvent, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { RoleBadge } from '@/components/ui/RoleBadge';
import { btnPrimary, inputClass, labelClass } from '@/components/ui/formStyles';

export function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile?.full_name) setFullName(profile.full_name);
  }, [profile?.full_name]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!profile?.id) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    const { error: err } = await supabase.from('profiles').update({ full_name: fullName.trim() }).eq('id', profile.id);
    if (err) setError(err.message);
    else {
      setSaved(true);
      await refreshProfile();
    }
    setBusy(false);
  }

  return (
    <div>
      <PageHeader title="My profile" description="Update your profile and account information." />

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardBody className="text-center">
            <div className="mx-auto flex size-20 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-2xl font-bold text-white">
              {(profile?.full_name || profile?.email || '?').slice(0, 2).toUpperCase()}
            </div>
            <p className="font-semibold text-lg mt-4">{profile?.full_name}</p>
            <p className="text-sm text-slate-500">{profile?.email}</p>
            {profile && <div className="mt-3 flex justify-center"><RoleBadge role={profile.role} /></div>}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="font-semibold text-slate-900">Account settings</h2>
          </CardHeader>
          <CardBody>
            <form onSubmit={onSave} className="space-y-4 max-w-md">
              <label className={labelClass}>
                Display name
                <input className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </label>
              <label className={labelClass}>
                Email
                <input readOnly className={inputClass + ' bg-slate-50 text-slate-500'} value={profile?.email ?? ''} />
              </label>
              <label className={labelClass}>
                Role
                <input readOnly className={inputClass + ' bg-slate-50 text-slate-500 capitalize'} value={profile?.role ?? ''} />
              </label>
              {error && <p className="text-sm text-rose-600">{error}</p>}
              {saved && <p className="text-sm text-emerald-600">Profile saved successfully.</p>}
              <button type="submit" disabled={busy} className={btnPrimary}>
                Save changes
              </button>
            </form>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
