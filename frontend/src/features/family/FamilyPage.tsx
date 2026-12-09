import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Phone,
  Plus,
  Shield,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {Modal} from '../../components/Modal';
import {useI18n} from '../../i18n/I18nContext';
import type {
  ChildAccessRecord,
  DeviceRegistrationResult,
  EmergencyContact,
} from '../../types/clms';
import {formatDateTime} from '../monitoring/freshness';

type FamilyTab = 'children' | 'devices' | 'access' | 'contacts';

/**
 * Family, tracking device, co-guardian access, and emergency contact hub.
 */
export function FamilyPage() {
  const {api, childrenList, invitations, devicesByChild, refreshAll} = useClms();
  const {t} = useI18n();

  const [activeTab, setActiveTab] = useState<FamilyTab>('children');
  const [selectedChildId, setSelectedChildId] = useState<string>(
    () => childrenList[0]?.childId ?? '',
  );
  const [accessList, setAccessList] = useState<ChildAccessRecord[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Add Child form
  const [childName, setChildName] = useState('');
  const [childBirthDate, setChildBirthDate] = useState('');
  const [childRel, setChildRel] = useState('PARENT');

  // Register Device form
  const [deviceType, setDeviceType] = useState('SMARTPHONE');
  const [deviceName, setDeviceName] = useState('');
  const [deviceIdentifier, setDeviceIdentifier] = useState('');
  const [issuedDevice, setIssuedDevice] = useState<DeviceRegistrationResult | null>(null);
  const [tokenCopied, setTokenCopied] = useState(false);

  // Co-guardian invite form
  const [inviteUsername, setInviteUsername] = useState('');
  const [inviteRel, setInviteRel] = useState('PARENT');
  const [inviteRole, setInviteRole] = useState<'GUARDIAN' | 'VIEWER'>('VIEWER');

  // Emergency contact form
  const [contactName, setContactName] = useState('');
  const [contactRel, setContactRel] = useState('MOTHER');
  const [contactPhone, setContactPhone] = useState('');
  const [contactPriority, setContactPriority] = useState('1');

  const childId = childrenList.some((c) => c.childId === selectedChildId)
    ? selectedChildId
    : childrenList[0]?.childId ?? '';

  const selectedChild = childrenList.find((c) => c.childId === childId) ?? null;
  const isGuardian = selectedChild?.accessRole !== 'VIEWER';
  const devices = devicesByChild[childId] ?? [];

  const loadChildGovernance = useCallback(async () => {
    if (!childId) {
      return;
    }
    const [loadedContacts, loadedAccess] = await Promise.all([
      api.listEmergencyContacts(childId).catch(() => [] as EmergencyContact[]),
      isGuardian
        ? api.listChildAccess(childId).catch(() => [] as ChildAccessRecord[])
        : Promise.resolve([] as ChildAccessRecord[]),
    ]);
    setContacts(loadedContacts);
    setAccessList(loadedAccess);
  }, [api, childId, isGuardian]);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      if (!childId) {
        if (active) {
          setContacts([]);
          setAccessList([]);
        }
        return;
      }
      const [loadedContacts, loadedAccess] = await Promise.all([
        api.listEmergencyContacts(childId).catch(() => [] as EmergencyContact[]),
        isGuardian
          ? api.listChildAccess(childId).catch(() => [] as ChildAccessRecord[])
          : Promise.resolve([] as ChildAccessRecord[]),
      ]);
      if (active) {
        setContacts(loadedContacts);
        setAccessList(loadedAccess);
      }
    };
    void sync();
    return () => {
      active = false;
    };
  }, [api, childId, isGuardian]);

  async function handleCreateChild(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const created = await api.createChild({
        fullName: childName.trim(),
        birthDate: childBirthDate || null,
        relationshipType: childRel.trim() || 'PARENT',
      });
      setChildName('');
      setChildBirthDate('');
      setSelectedChildId(created.childId);
      await refreshAll();
      setNotice(`Added ${created.fullName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create child.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRegisterDevice(event: FormEvent) {
    event.preventDefault();
    if (!childId) {
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api.registerDevice(childId, {
        deviceType,
        deviceName: deviceName.trim() || undefined,
        identifier: deviceIdentifier.trim(),
      });
      setDeviceName('');
      setDeviceIdentifier('');
      setTokenCopied(false);
      setIssuedDevice(result);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register device.');
    } finally {
      setBusy(false);
    }
  }

  async function handleInviteParent(event: FormEvent) {
    event.preventDefault();
    if (!childId) {
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.inviteParent(childId, {
        username: inviteUsername.trim(),
        relationshipType: inviteRel.trim() || 'GUARDIAN',
        accessRole: inviteRole,
      });
      setInviteUsername('');
      await loadChildGovernance();
      setNotice('Invitation sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not invite parent.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateContact(event: FormEvent) {
    event.preventDefault();
    if (!childId) {
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.createEmergencyContact(childId, {
        contactName: contactName.trim(),
        relationship: contactRel.trim(),
        phoneNumber: contactPhone.trim(),
        priority: Number(contactPriority),
      });
      setContactName('');
      setContactPhone('');
      await loadChildGovernance();
      setNotice('Emergency contact added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create emergency contact.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t.family.title}</h1>
          <p>{t.family.subtitle}</p>
        </div>

        {childrenList.length > 0 && (
          <div>
            <label className="sr-only" htmlFor="family-child-select">
              Active child
            </label>
            <select
              id="family-child-select"
              className="input"
              style={{width: 'auto', minWidth: 200}}
              value={childId}
              onChange={(event) => setSelectedChildId(event.target.value)}
            >
              {childrenList.map((child) => (
                <option key={child.childId} value={child.childId}>
                  {child.fullName} ({child.accessRole ?? 'GUARDIAN'})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="alert-banner alert-banner-danger" style={{marginBottom: 16}} role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert-banner alert-banner-success" style={{marginBottom: 16}} role="status">
          {notice}
        </div>
      )}

      <div className="filter-toolbar">
        <div className="tab-group" role="tablist">
          {(
            [
              ['children', t.family.tabChildren],
              ['devices', t.family.tabDevices],
              ['access', t.family.tabAccess],
              ['contacts', t.family.tabContacts],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={activeTab === tabKey}
              aria-pressed={activeTab === tabKey}
              onClick={() => {
                setActiveTab(tabKey);
                setError('');
                setNotice('');
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'children' && (
        <div className="two-col-grid">
          <section className="panel">
            <div className="panel-header">
              <h2>{t.family.addChild}</h2>
              <Plus size={18} color="#1488D8" />
            </div>
            <form
              className="panel-body"
              onSubmit={handleCreateChild}
              style={{display: 'flex', flexDirection: 'column', gap: 14}}
            >
              <div className="field">
                <label htmlFor="new-child-name">Child full name</label>
                <input
                  id="new-child-name"
                  className="input"
                  value={childName}
                  onChange={(event) => setChildName(event.target.value)}
                  required
                />
              </div>

              <div className="coord-pair">
                <div className="field">
                  <label htmlFor="new-child-birth">Birth date (optional)</label>
                  <input
                    id="new-child-birth"
                    className="input"
                    type="date"
                    value={childBirthDate}
                    onChange={(event) => setChildBirthDate(event.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="new-child-rel">Relationship</label>
                  <input
                    id="new-child-rel"
                    className="input"
                    value={childRel}
                    onChange={(event) => setChildRel(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-actions-end">
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {t.family.addChild}
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Linked Children ({childrenList.length})</h2>
              <Users size={18} color="#1488D8" />
            </div>
            {childrenList.length === 0 ? (
              <div className="panel-body small muted">No children linked yet.</div>
            ) : (
              childrenList.map((child) => (
                <div key={child.childId} className="list-row">
                  <div>
                    <strong style={{display: 'block'}}>{child.fullName}</strong>
                    <span className="tiny muted mono">{child.childId}</span>
                  </div>
                  <span className="badge badge-primary">{child.accessRole ?? 'GUARDIAN'}</span>
                </div>
              ))
            )}

            {invitations.length > 0 && (
              <>
                <div
                  className="panel-header"
                  style={{borderTop: '1px solid var(--color-border)'}}
                >
                  <h2>{t.family.pendingInvitations}</h2>
                </div>
                {invitations.map((invite) => (
                  <div key={invite.childId} className="list-row">
                    <div>
                      <strong>{invite.childName}</strong>
                      <span className="tiny muted" style={{display: 'block'}}>
                        {invite.relationshipType} · {invite.accessRole}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await api.acceptInvitation(invite.childId);
                          await refreshAll();
                          setNotice(`Accepted access for ${invite.childName}.`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {t.family.acceptInvitation}
                    </button>
                  </div>
                ))}
              </>
            )}
          </section>
        </div>
      )}

      {activeTab === 'devices' && (
        <div className="two-col-grid">
          <section className="panel">
            <div className="panel-header">
              <h2>{t.family.registerDevice}</h2>
              <Smartphone size={18} color="#1488D8" />
            </div>
            <form
              className="panel-body"
              onSubmit={handleRegisterDevice}
              style={{display: 'flex', flexDirection: 'column', gap: 14}}
            >
              <div className="field">
                <label htmlFor="dev-type">Device type</label>
                <select
                  id="dev-type"
                  className="input"
                  value={deviceType}
                  onChange={(event) => setDeviceType(event.target.value)}
                  disabled={!isGuardian || !childId}
                >
                  <option value="SMARTPHONE">SMARTPHONE</option>
                  <option value="SMARTWATCH">SMARTWATCH</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="dev-name">Friendly name (optional)</label>
                <input
                  id="dev-name"
                  className="input"
                  placeholder="e.g., Minh An's Pixel"
                  value={deviceName}
                  onChange={(event) => setDeviceName(event.target.value)}
                  disabled={!isGuardian || !childId}
                />
              </div>
              <div className="field">
                <label htmlFor="dev-identifier">Unique device identifier / serial</label>
                <input
                  id="dev-identifier"
                  className="input"
                  minLength={4}
                  placeholder="e.g., android-pixel-001"
                  value={deviceIdentifier}
                  onChange={(event) => setDeviceIdentifier(event.target.value)}
                  required
                  disabled={!isGuardian || !childId}
                />
              </div>
              <div className="form-actions-end">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !isGuardian || !childId}
                >
                  <KeyRound size={15} />
                  {t.family.registerDevice}
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>
                Devices for {selectedChild?.fullName ?? 'Child'} ({devices.length})
              </h2>
            </div>
            {devices.length === 0 ? (
              <div className="panel-body small muted">No tracking devices registered yet.</div>
            ) : (
              devices.map((device) => (
                <div key={device.deviceId} className="list-row">
                  <div>
                    <strong style={{display: 'block'}}>
                      {device.deviceName || device.deviceType}
                    </strong>
                    <span className="tiny muted mono" style={{display: 'block'}}>
                      {device.deviceId}
                    </span>
                    <span className="tiny muted">
                      Last seen: {formatDateTime(device.lastSeenAt)}
                    </span>
                  </div>
                  <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                    <span
                      className={`badge ${
                        device.deviceStatus === 'ACTIVE' ? 'badge-success' : 'badge-neutral'
                      }`}
                    >
                      {device.deviceStatus}
                    </span>
                    {device.deviceStatus === 'ACTIVE' && isGuardian && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await api.revokeDevice(childId, device.deviceId);
                            await refreshAll();
                            setNotice('Device revoked.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {activeTab === 'access' && (
        <div className="two-col-grid">
          <section className="panel">
            <div className="panel-header">
              <h2>{t.family.inviteParent}</h2>
              <UserPlus size={18} color="#1488D8" />
            </div>
            <form
              className="panel-body"
              onSubmit={handleInviteParent}
              style={{display: 'flex', flexDirection: 'column', gap: 14}}
            >
              <div className="field">
                <label htmlFor="invite-username">Parent username</label>
                <input
                  id="invite-username"
                  className="input"
                  value={inviteUsername}
                  onChange={(event) => setInviteUsername(event.target.value)}
                  required
                  disabled={!isGuardian || !childId}
                />
              </div>
              <div className="coord-pair">
                <div className="field">
                  <label htmlFor="invite-rel">Relationship</label>
                  <input
                    id="invite-rel"
                    className="input"
                    value={inviteRel}
                    onChange={(event) => setInviteRel(event.target.value)}
                    required
                    disabled={!isGuardian || !childId}
                  />
                </div>
                <div className="field">
                  <label htmlFor="invite-role">Access role</label>
                  <select
                    id="invite-role"
                    className="input"
                    value={inviteRole}
                    onChange={(event) =>
                      setInviteRole(event.target.value as 'GUARDIAN' | 'VIEWER')
                    }
                    disabled={!isGuardian || !childId}
                  >
                    <option value="VIEWER">VIEWER (Read-only)</option>
                    <option value="GUARDIAN">GUARDIAN (Full control)</option>
                  </select>
                </div>
              </div>
              <div className="form-actions-end">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !isGuardian || !childId}
                >
                  {t.family.inviteParent}
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Authorized Parents & Guardians</h2>
              <Shield size={18} color="#1488D8" />
            </div>
            {!isGuardian ? (
              <div className="panel-body small muted">
                Only active GUARDIAN accounts can manage co-guardian permissions.
              </div>
            ) : accessList.length === 0 ? (
              <div className="panel-body small muted">No access records loaded.</div>
            ) : (
              accessList.map((entry) => (
                <div key={entry.parentId} className="list-row">
                  <div>
                    <strong style={{display: 'block'}}>
                      {entry.parentFullName ?? entry.parentUsername ?? entry.parentId}
                    </strong>
                    <span className="tiny muted">
                      {entry.relationshipType} · {entry.accessRole}
                    </span>
                  </div>
                  <div style={{display: 'flex', gap: 8, alignItems: 'center'}}>
                    <span
                      className={`badge ${
                        entry.accessStatus === 'ACTIVE'
                          ? 'badge-success'
                          : entry.accessStatus === 'PENDING'
                            ? 'badge-warning'
                            : 'badge-neutral'
                      }`}
                    >
                      {entry.accessStatus}
                    </span>
                    {entry.accessStatus !== 'REVOKED' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          setError('');
                          try {
                            await api.revokeAccess(childId, entry.parentId);
                            await loadChildGovernance();
                            setNotice('Access revoked.');
                          } catch (err) {
                            setError(
                              err instanceof Error ? err.message : 'Unable to revoke access.',
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {activeTab === 'contacts' && (
        <div className="two-col-grid">
          <section className="panel">
            <div className="panel-header">
              <h2>{t.family.addContact}</h2>
              <Phone size={18} color="#1488D8" />
            </div>
            <form
              className="panel-body"
              onSubmit={handleCreateContact}
              style={{display: 'flex', flexDirection: 'column', gap: 14}}
            >
              <div className="field">
                <label htmlFor="contact-name">Contact name</label>
                <input
                  id="contact-name"
                  className="input"
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                  required
                  disabled={!isGuardian || !childId}
                />
              </div>
              <div className="coord-pair">
                <div className="field">
                  <label htmlFor="contact-rel">Relationship</label>
                  <input
                    id="contact-rel"
                    className="input"
                    value={contactRel}
                    onChange={(event) => setContactRel(event.target.value)}
                    required
                    disabled={!isGuardian || !childId}
                  />
                </div>
                <div className="field">
                  <label htmlFor="contact-priority">Priority (1-20)</label>
                  <input
                    id="contact-priority"
                    className="input"
                    type="number"
                    min={1}
                    max={20}
                    value={contactPriority}
                    onChange={(event) => setContactPriority(event.target.value)}
                    required
                    disabled={!isGuardian || !childId}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="contact-phone">Phone number</label>
                <input
                  id="contact-phone"
                  className="input"
                  value={contactPhone}
                  onChange={(event) => setContactPhone(event.target.value)}
                  required
                  disabled={!isGuardian || !childId}
                />
              </div>
              <div className="form-actions-end">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !isGuardian || !childId}
                >
                  {t.family.addContact}
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Emergency Contacts ({contacts.length})</h2>
            </div>
            {contacts.length === 0 ? (
              <div className="panel-body small muted">No emergency contacts added yet.</div>
            ) : (
              contacts.map((contact) => (
                <div key={contact.contactId} className="list-row">
                  <div>
                    <strong style={{display: 'block'}}>
                      #{contact.priority} · {contact.contactName}
                    </strong>
                    <span className="tiny muted">
                      {contact.relationship} · {contact.phoneNumber}
                    </span>
                  </div>
                  {isGuardian && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      disabled={busy}
                      aria-label={`Remove ${contact.contactName}`}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await api.deleteEmergencyContact(childId, contact.contactId);
                          await loadChildGovernance();
                          setNotice('Contact removed.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {issuedDevice && (
        <Modal
          title={t.family.oneTimeTokenTitle}
          onClose={() => setIssuedDevice(null)}
        >
          <div className="alert-banner alert-banner-warning" style={{marginBottom: 16}}>
            <span className="small">{t.family.oneTimeTokenWarn}</span>
          </div>

          <div className="kv-list" style={{marginBottom: 14}}>
            <div className="kv-row">
              <dt>Child ID</dt>
              <dd className="mono tiny">{issuedDevice.device.childId}</dd>
            </div>
            <div className="kv-row">
              <dt>Device ID</dt>
              <dd className="mono tiny">{issuedDevice.device.deviceId}</dd>
            </div>
          </div>

          <div className="field">
            <label htmlFor="issued-device-token">One-time device token</label>
            <div style={{display: 'flex', gap: 8}}>
              <input
                id="issued-device-token"
                className="input mono small"
                readOnly
                value={issuedDevice.deviceToken}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  await navigator.clipboard?.writeText(issuedDevice.deviceToken);
                  setTokenCopied(true);
                }}
              >
                {tokenCopied ? <Check size={16} /> : <Copy size={16} />}
                {tokenCopied ? t.common.copied : t.common.copy}
              </button>
            </div>
          </div>

          <div className="dialog-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIssuedDevice(null)}
            >
              {t.common.close}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
