import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Save, Shield, Trash2, UserCheck } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export function ProfilePage() {
  const { accessToken, user, configured } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [profile, setProfile] = useState({
    fullName: '',
    dateOfBirth: '',
    age: '',
    bloodGroup: '',
    preferredHospital: '',
    knownAllergies: '',
    existingConditions: '',
    currentMedications: '',
    emergencyShareConsent: false,
  });

  const [contacts, setContacts] = useState([]);
  const [contactForm, setContactForm] = useState({
    contactName: '',
    relationship: '',
    phone: '',
    email: '',
    notifyOnCritical: true,
    notifyOnUrgent: false,
    allowLocationSharing: false,
    consentGranted: true,
  });

  useEffect(() => {
    document.title = 'Emergency Profile & Contacts — Care Connect AI';
  }, []);

  const loadProfileData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    const [profRes, contactRes] = await Promise.all([
      apiRequest('/api/profile', {}, accessToken),
      apiRequest('/api/emergency/contacts', {}, accessToken),
    ]);
    setLoading(false);

    if (profRes.ok && profRes.data?.profile) {
      const p = profRes.data.profile;
      setProfile({
        fullName: p.full_name || '',
        dateOfBirth: p.date_of_birth || '',
        age: p.age != null ? String(p.age) : '',
        bloodGroup: p.blood_group || '',
        preferredHospital: p.preferred_hospital || '',
        knownAllergies: (p.known_allergies || []).join(', '),
        existingConditions: (p.existing_conditions || []).join(', '),
        currentMedications: (p.current_medications || []).join(', '),
        emergencyShareConsent: Boolean(p.emergency_share_consent),
      });
    }
    if (contactRes.ok && contactRes.data?.contacts) {
      setContacts(contactRes.data.contacts);
    }
  }, [accessToken]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const toList = (str) =>
    str
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    setError('');
    setNotice('');

    const res = await apiRequest(
      '/api/profile',
      {
        method: 'PUT',
        body: JSON.stringify({
          fullName: profile.fullName || null,
          dateOfBirth: profile.dateOfBirth || null,
          age: profile.age ? Number(profile.age) : null,
          bloodGroup: profile.bloodGroup || null,
          preferredHospital: profile.preferredHospital || null,
          knownAllergies: toList(profile.knownAllergies),
          existingConditions: toList(profile.existingConditions),
          currentMedications: toList(profile.currentMedications),
          emergencyShareConsent: profile.emergencyShareConsent,
          consents: {
            location_sharing: profile.emergencyShareConsent,
            trusted_contact_alerts: profile.emergencyShareConsent,
          },
        }),
      },
      accessToken
    );
    setSaving(false);
    if (res.ok) {
      setNotice('Emergency profile and consent preferences saved.');
    } else {
      setError(res.data?.error || 'Could not save profile.');
    }
  };

  const handleDeleteProfile = async () => {
    if (!accessToken) return;
    const res = await apiRequest('/api/profile', { method: 'DELETE' }, accessToken);
    if (res.ok) {
      setProfile({
        fullName: '',
        dateOfBirth: '',
        age: '',
        bloodGroup: '',
        preferredHospital: '',
        knownAllergies: '',
        existingConditions: '',
        currentMedications: '',
        emergencyShareConsent: false,
      });
      setNotice('Emergency profile cleared.');
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    const res = await apiRequest(
      '/api/emergency/contacts',
      { method: 'POST', body: JSON.stringify(contactForm) },
      accessToken
    );
    if (res.ok && res.data?.contact) {
      setContacts((prev) => [res.data.contact, ...prev]);
      setContactForm({
        contactName: '',
        relationship: '',
        phone: '',
        email: '',
        notifyOnCritical: true,
        notifyOnUrgent: false,
        allowLocationSharing: false,
        consentGranted: true,
      });
    } else {
      setError(res.data?.error || 'Could not add trusted contact.');
    }
  };

  const toggleContactConsent = async (contact, field) => {
    if (!accessToken) return;
    const mapPayload = {
      id: contact.id,
      [field === 'consent_granted'
        ? 'consentGranted'
        : field === 'allow_location_sharing'
          ? 'allowLocationSharing'
          : 'isVerified']: !contact[field],
    };
    const res = await apiRequest(
      '/api/emergency/contacts',
      { method: 'PATCH', body: JSON.stringify(mapPayload) },
      accessToken
    );
    if (res.ok && res.data?.contact) {
      setContacts((prev) =>
        prev.map((c) => (c.id === contact.id ? res.data.contact : c))
      );
    }
  };

  const deleteContact = async (id) => {
    if (!accessToken) return;
    const res = await apiRequest(
      `/api/emergency/contacts?id=${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      accessToken
    );
    if (res.ok) {
      setContacts((prev) => prev.filter((c) => c.id !== id));
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-extrabold text-navy">
          Emergency Profile &amp; Trusted Contacts
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Optionally save allergy, condition, and blood-group details and manage
          consent-based emergency contacts. Nothing is shared without explicit consent.
        </p>

        {!configured || !user ? (
          <div className="mt-6 rounded-3xl border bg-card p-6 shadow-soft">
            <p className="font-bold text-navy">Sign in required</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to create or edit your private Emergency Profile and Trusted
              Contacts.
            </p>
            <Link
              to="/login"
              className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-white"
            >
              Go to Login
            </Link>
          </div>
        ) : loading ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading profile...
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Emergency Profile */}
            <form
              onSubmit={handleSaveProfile}
              className="space-y-4 rounded-3xl border bg-card p-6 shadow-soft"
            >
              <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
                <Shield className="size-5 text-primary" />
                Emergency Profile
              </h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold" htmlFor="pName">
                    Full Name
                  </label>
                  <input
                    id="pName"
                    value={profile.fullName}
                    onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold" htmlFor="pBlood">
                    Blood Group (optional)
                  </label>
                  <input
                    id="pBlood"
                    placeholder="e.g. O+"
                    value={profile.bloodGroup}
                    onChange={(e) =>
                      setProfile({ ...profile, bloodGroup: e.target.value })
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold" htmlFor="pDob">
                    Date of Birth
                  </label>
                  <input
                    id="pDob"
                    type="date"
                    value={profile.dateOfBirth}
                    onChange={(e) =>
                      setProfile({ ...profile, dateOfBirth: e.target.value })
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold" htmlFor="pAge">
                    Age (optional)
                  </label>
                  <input
                    id="pAge"
                    type="number"
                    min="0"
                    max="130"
                    value={profile.age}
                    onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold" htmlFor="pAllergies">
                  Known Allergies (comma-separated)
                </label>
                <input
                  id="pAllergies"
                  placeholder="e.g. Penicillin, Peanuts"
                  value={profile.knownAllergies}
                  onChange={(e) =>
                    setProfile({ ...profile, knownAllergies: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold" htmlFor="pConditions">
                  Existing Medical Conditions (comma-separated)
                </label>
                <input
                  id="pConditions"
                  placeholder="e.g. Asthma, Hypertension"
                  value={profile.existingConditions}
                  onChange={(e) =>
                    setProfile({ ...profile, existingConditions: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold" htmlFor="pMeds">
                  Current Medications (comma-separated)
                </label>
                <input
                  id="pMeds"
                  value={profile.currentMedications}
                  onChange={(e) =>
                    setProfile({ ...profile, currentMedications: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold" htmlFor="pHosp">
                  Preferred Hospital (optional)
                </label>
                <input
                  id="pHosp"
                  value={profile.preferredHospital}
                  onChange={(e) =>
                    setProfile({ ...profile, preferredHospital: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-secondary/70 p-3 text-xs">
                <input
                  type="checkbox"
                  checked={profile.emergencyShareConsent}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      emergencyShareConsent: e.target.checked,
                    })
                  }
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>
                  I consent to allow location &amp; trusted contact alerts when I trigger
                  an emergency notification.
                </span>
              </label>

              {notice && (
                <p className="rounded-xl bg-success-soft px-3 py-2 text-xs text-ink">
                  {notice}
                </p>
              )}
              {error && (
                <p className="rounded-xl bg-emergency-soft px-3 py-2 text-xs text-emergency">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary/90"
                >
                  <Save className="size-4" />
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteProfile}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-red-200 px-4 text-sm font-semibold text-emergency hover:bg-emergency-soft"
                >
                  <Trash2 className="size-4" />
                  Delete Profile Data
                </button>
              </div>
            </form>

            {/* Trusted Contacts */}
            <section className="space-y-4">
              <form
                onSubmit={handleAddContact}
                className="space-y-3 rounded-3xl border bg-card p-6 shadow-soft"
              >
                <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
                  <UserCheck className="size-5 text-primary" />
                  Trusted Emergency Contacts
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Contact Name"
                    value={contactForm.contactName}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, contactName: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                  <input
                    placeholder="Relationship"
                    value={contactForm.relationship}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, relationship: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    type="email"
                    placeholder="Contact Email"
                    value={contactForm.email}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, email: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                  <input
                    placeholder="Phone"
                    value={contactForm.phone}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, phone: e.target.value })
                    }
                    className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5 text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={contactForm.consentGranted}
                      onChange={(e) =>
                        setContactForm({
                          ...contactForm,
                          consentGranted: e.target.checked,
                        })
                      }
                    />
                    Grant notification consent for this contact
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={contactForm.allowLocationSharing}
                      onChange={(e) =>
                        setContactForm({
                          ...contactForm,
                          allowLocationSharing: e.target.checked,
                        })
                      }
                    />
                    Allow sharing GPS location when triggered
                  </label>
                </div>

                <button
                  type="submit"
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white"
                >
                  <Plus className="size-4" />
                  Add Trusted Contact
                </button>
              </form>

              {contacts.map((c) => (
                <article
                  key={c.id}
                  className="rounded-2xl border bg-card p-4 shadow-soft"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-navy">
                        {c.contact_name}{' '}
                        {c.relationship && (
                          <span className="text-xs font-normal text-muted-foreground">
                            ({c.relationship})
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {c.email} {c.phone ? `· ${c.phone}` : ''}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        c.consent_granted
                          ? 'bg-success-soft text-success'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {c.consent_granted ? 'Consent Active' : 'Consent Revoked'}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => toggleContactConsent(c, 'is_verified')}
                      className="cursor-pointer rounded-lg border border-input px-2.5 py-1 text-xs font-semibold"
                    >
                      {c.is_verified ? 'Verified' : 'Mark Verified'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleContactConsent(c, 'allow_location_sharing')}
                      className="cursor-pointer rounded-lg border border-input px-2.5 py-1 text-xs font-semibold"
                    >
                      Location: {c.allow_location_sharing ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleContactConsent(c, 'consent_granted')}
                      className="cursor-pointer rounded-lg border border-input px-2.5 py-1 text-xs font-semibold"
                    >
                      {c.consent_granted ? 'Revoke Consent' : 'Grant Consent'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteContact(c.id)}
                      className="cursor-pointer rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-emergency"
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
