import { useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Button, Card, Input } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';
import { extractErrorMessage, formatDate } from '../constants.js';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPw, setSavingPw] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.patch('/auth/me', profileForm);
      updateUser(res.data.user);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await api.patch('/auth/password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">Profile</h1>
        <p className="text-sm text-slate-600 mt-1">
          Manage your account details and password.
        </p>
      </div>

      <Card>
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Account details
        </h2>
        <div className="mb-5 text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
          <span>Email: <strong className="text-slate-700">{user?.email}</strong></span>
          <span>Role: <strong className="text-slate-700">{user?.role}</strong></span>
          <span>Joined: <strong className="text-slate-700">{formatDate(user?.createdAt)}</strong></span>
        </div>

        <form onSubmit={saveProfile} className="space-y-4">
          <Input
            label="Full name"
            required
            value={profileForm.fullName}
            onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
          />
          <Input
            label="Phone number"
            value={profileForm.phone}
            onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
            placeholder="0300-0000000"
          />
          <Button type="submit" loading={savingProfile}>
            Save changes
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Change password
        </h2>
        <form onSubmit={changePassword} className="space-y-4">
          <Input
            label="Current password"
            type="password"
            required
            value={pwForm.currentPassword}
            onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
          />
          <Input
            label="New password"
            type="password"
            required
            minLength={8}
            value={pwForm.newPassword}
            onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
          />
          <Input
            label="Confirm new password"
            type="password"
            required
            value={pwForm.confirmPassword}
            onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
          />
          <Button type="submit" variant="secondary" loading={savingPw}>
            Update password
          </Button>
        </form>
      </Card>
    </div>
  );
}
