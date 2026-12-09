import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {
  Check,
  Link2,
  Pencil,
  Phone,
  RefreshCw,
  Shield,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  Watch,
  X,
} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {useI18n} from '../../i18n/I18nContext';
import type {
  ChildAccessRecord,
  ChildProfile,
  EmergencyContact,
  TrackingDevice,
} from '../../types/clms';
import {formatDateTime} from '../monitoring/freshness';

type FamilyTab = 'children' | 'devices' | 'access' | 'contacts';
type DeviceFilter = 'all' | 'unassigned' | 'linked';

/**
 * Family, registered-device linking, co-guardian access, and emergency contact hub.
 */
export function FamilyPage() {
  const {api, childrenList, invitations, allDevices, refreshAll} = useClms();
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

  // Inline child profile edit state
  const [editingChildId, setEditingChildId] = useState<string | null>(null);
  const [editingChildName, setEditingChildName] = useState('');
  const [editingChildBirthDate, setEditingChildBirthDate] = useState('');

  // Device filter, link selections, and inline rename state
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>('all');
  const [showRevoked, setShowRevoked] = useState(false);
  const [revokedDevices, setRevokedDevices] = useState<TrackingDevice[]>([]);
  const [draftLinkByDevice, setDraftLinkByDevice] = useState<Record<string, string>>({});
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [editingDeviceName, setEditingDeviceName] = useState('');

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
  const guardianChildren = childrenList.filter((c) => c.accessRole !== 'VIEWER');

  const visibleDevices = showRevoked ? revokedDevices : allDevices;
  const unassignedCount = visibleDevices.filter((d) => !d.childId).length;
  const filteredDevices = visibleDevices.filter((device) => {
    if (deviceFilter === 'unassigned') {
      return !device.childId;
    }
    if (deviceFilter === 'linked') {
      return Boolean(device.childId);
    }
    return true;
  });

  useEffect(() => {
    if (!showRevoked) {
      return;
    }
    let active = true;
    const syncRevoked = async () => {
      const list = await api.listAllDevices(true).catch(() => allDevices);
      if (active) {
        setRevokedDevices(list);
      }
    };
    void syncRevoked();
    return () => {
      active = false;
    };
  }, [api, showRevoked, allDevices]);

  const canManageDevice = (device: TrackingDevice): boolean => {
    if (!device.childId) {
      return true;
    }
    const child = childrenList.find((c) => c.childId === device.childId);
    return child?.accessRole !== 'VIEWER';
  };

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

  async function handleSaveChild(child: ChildProfile) {
    const trimmed = editingChildName.trim();
    if (!trimmed) {
      setError('Child full name cannot be empty.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.updateChild(child.childId, {
        fullName: trimmed,
        birthDate: editingChildBirthDate || null,
      });
      setEditingChildId(null);
      await refreshAll();
      setNotice(`Updated ${trimmed}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update child profile.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLinkDevice(device: TrackingDevice, targetChildId: string | null) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await api.updateDevice(device.deviceId, {childId: targetChildId});
      setDraftLinkByDevice((prev) => {
        const next = {...prev};
        delete next[device.deviceId];
        return next;
      });
      await refreshAll();
      setNotice(
        updated.childName
          ? `Linked ${updated.deviceName || updated.deviceType} to ${updated.childName}.`
          : `Unlinked ${updated.deviceName || updated.deviceType}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update device link.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDeviceName(device: TrackingDevice) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.updateDevice(device.deviceId, {
        deviceName: editingDeviceName.trim() || null,
      });
      setEditingDeviceId(null);
      setEditingDeviceName('');
      await refreshAll();
      setNotice('Device name updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename device.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeDevice(device: TrackingDevice) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.revokeDeviceById(device.deviceId);
      await refreshAll();
      setNotice('Device revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke device.');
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

        {childrenList.length > 0 && activeTab !== 'devices' && activeTab !== 'children' && (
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
              [
                'devices',
                unassignedCount > 0
                  ? `${t.family.tabDevices} (${unassignedCount})`
                  : t.family.tabDevices,
              ],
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
        <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
          <div className="alert-banner alert-banner-info" role="status">
            <Users size={18} style={{flexShrink: 0}} />
            <span className="small" style={{flex: 1}}>
              {t.family.childrenMobileHint}
            </span>
          </div>

          <section className="panel">
            <div className="panel-header">
              <h2>Linked Children ({childrenList.length})</h2>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void refreshAll().finally(() => setBusy(false));
                }}
              >
                <RefreshCw size={14} />
                {t.family.refreshDevices}
              </button>
            </div>

            {childrenList.length === 0 ? (
              <div className="panel-body small muted">{t.family.noChildrenYet}</div>
            ) : (
              childrenList.map((child) => {
                const isEditingChild = editingChildId === child.childId;
                const childDeviceCount = allDevices.filter(
                  (d) => d.childId === child.childId && d.deviceStatus === 'ACTIVE',
                ).length;

                return (
                  <div key={child.childId} className="list-row" style={{flexWrap: 'wrap'}}>
                    {isEditingChild ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          flexWrap: 'wrap',
                          flex: 1,
                        }}
                      >
                        <input
                          type="text"
                          className="input"
                          aria-label="Edit child full name"
                          style={{width: 'auto', minWidth: 200, height: 36}}
                          value={editingChildName}
                          onChange={(event) => setEditingChildName(event.target.value)}
                        />
                        <input
                          type="date"
                          className="input"
                          aria-label="Edit child birth date"
                          style={{width: 'auto', height: 36}}
                          value={editingChildBirthDate}
                          onChange={(event) => setEditingChildBirthDate(event.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={busy}
                          aria-label={`Save ${child.fullName}`}
                          onClick={() => void handleSaveChild(child)}
                        >
                          <Check size={14} />
                          {t.common.save}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setEditingChildId(null)}
                        >
                          {t.common.cancel}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div style={{minWidth: 0, flex: 1}}>
                          <strong style={{display: 'block'}}>{child.fullName}</strong>
                          <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4}}>
                            <span className="tiny muted mono">{child.childId.slice(0, 8)}</span>
                            {child.birthDate && (
                              <span className="tiny muted">· Born {child.birthDate}</span>
                            )}
                            <span className="tiny muted">
                              · {childDeviceCount}{' '}
                              {childDeviceCount === 1 ? 'active device' : 'active devices'}
                            </span>
                          </div>
                        </div>

                        <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                          <span className="badge badge-primary">
                            {child.accessRole ?? 'GUARDIAN'}
                          </span>
                          {child.accessRole !== 'VIEWER' && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              aria-label={`${t.family.editChild} ${child.fullName}`}
                              onClick={() => {
                                setEditingChildId(child.childId);
                                setEditingChildName(child.fullName);
                                setEditingChildBirthDate(child.birthDate ?? '');
                              }}
                            >
                              <Pencil size={13} />
                              {t.family.editChild}
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })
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
        <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
          <section className="panel">
            <div className="panel-header">
              <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                <Smartphone size={18} color="#1A73E8" />
                <h2>{t.family.devicesWorkflowTitle}</h2>
              </div>
            </div>
            <div className="panel-body">
              <div className="workflow-steps-grid">
                <div className="workflow-step-card">
                  <span className="workflow-step-num">1</span>
                  <p className="small">{t.family.devicesStep1}</p>
                </div>
                <div className="workflow-step-card">
                  <span className="workflow-step-num">2</span>
                  <p className="small">{t.family.devicesStep2}</p>
                </div>
                <div className="workflow-step-card">
                  <span className="workflow-step-num">3</span>
                  <p className="small">{t.family.devicesStep3}</p>
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header" style={{flexWrap: 'wrap', gap: 12}}>
              <h2>
                {t.family.registeredDevicesTitle} ({filteredDevices.length})
              </h2>

              <div style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap'}}>
                <div className="tab-group" role="group" aria-label="Filter devices">
                  {(
                    [
                      ['all', t.family.filterAll],
                      ['unassigned', t.family.filterUnassigned],
                      ['linked', t.family.filterLinked],
                    ] as const
                  ).map(([filterKey, label]) => (
                    <button
                      key={filterKey}
                      type="button"
                      aria-pressed={deviceFilter === filterKey}
                      onClick={() => setDeviceFilter(filterKey)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.8125rem',
                    color: 'var(--color-muted)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showRevoked}
                    onChange={(event) => setShowRevoked(event.target.checked)}
                  />
                  Show revoked
                </label>

                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    void refreshAll().finally(() => setBusy(false));
                  }}
                >
                  <RefreshCw size={14} />
                  {t.family.refreshDevices}
                </button>
              </div>
            </div>

            {filteredDevices.length === 0 ? (
              <div className="panel-body small muted">{t.family.noRegisteredDevices}</div>
            ) : (
              filteredDevices.map((device) => {
                const editable = canManageDevice(device);
                const selectedLink = draftLinkByDevice[device.deviceId] ?? (device.childId ?? '');
                const hasLinkChange = selectedLink !== (device.childId ?? '');
                const isEditingName = editingDeviceId === device.deviceId;
                const linkedChildName =
                  device.childName ??
                  childrenList.find((c) => c.childId === device.childId)?.fullName ??
                  null;

                return (
                  <div key={device.deviceId} className="list-row" style={{flexWrap: 'wrap'}}>
                    <div className="list-row-left">
                      <div
                        className="list-icon"
                        style={{
                          background: device.childId ? '#E8F0FE' : '#FEF7E0',
                          color: device.childId ? '#1967D2' : '#B06000',
                        }}
                      >
                        {device.deviceType === 'SMARTWATCH' ? (
                          <Watch size={18} />
                        ) : (
                          <Smartphone size={18} />
                        )}
                      </div>

                      <div style={{minWidth: 0, flex: 1}}>
                        {isEditingName ? (
                          <div style={{display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap'}}>
                            <input
                              type="text"
                              className="input"
                              aria-label="Device friendly name"
                              style={{width: 'auto', minWidth: 180, height: 34}}
                              value={editingDeviceName}
                              onChange={(event) => setEditingDeviceName(event.target.value)}
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={busy}
                              aria-label="Save device name"
                              onClick={() => void handleSaveDeviceName(device)}
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              aria-label={t.common.cancel}
                              onClick={() => {
                                setEditingDeviceId(null);
                                setEditingDeviceName('');
                              }}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <div style={{display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'}}>
                            <strong>{device.deviceName || device.deviceType}</strong>
                            {device.deviceStatus === 'ACTIVE' && editable && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{minHeight: 26, padding: '2px 8px'}}
                                aria-label={`${t.family.renameDevice} ${device.deviceName || device.deviceType}`}
                                onClick={() => {
                                  setEditingDeviceId(device.deviceId);
                                  setEditingDeviceName(device.deviceName ?? '');
                                }}
                              >
                                <Pencil size={12} />
                                {t.family.renameDevice}
                              </button>
                            )}
                          </div>
                        )}

                        <div style={{display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4}}>
                          <span className="tiny muted mono">{device.deviceId.slice(0, 8)}</span>
                          <span className="tiny muted">· {device.deviceType}</span>
                          <span className="tiny muted">
                            · Last seen: {formatDateTime(device.lastSeenAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="device-link-controls">
                      <span
                        className={`badge ${
                          device.childId ? 'badge-primary' : 'badge-warning'
                        }`}
                      >
                        {device.childId
                          ? `${t.family.linkedToPrefix} · ${linkedChildName ?? device.childId.slice(0, 8)}`
                          : t.family.unassignedBadge}
                      </span>

                      <span
                        className={`badge ${
                          device.deviceStatus === 'ACTIVE' ? 'badge-success' : 'badge-neutral'
                        }`}
                      >
                        {device.deviceStatus}
                      </span>

                      {device.deviceStatus === 'ACTIVE' && editable && (
                        <>
                          <select
                            className="input"
                            style={{width: 'auto', minWidth: 185, height: 34}}
                            aria-label={`Assign child for ${device.deviceName || device.deviceId}`}
                            value={selectedLink}
                            disabled={busy}
                            onChange={(event) => {
                              const nextChild = event.target.value;
                              setDraftLinkByDevice((prev) => ({
                                ...prev,
                                [device.deviceId]: nextChild,
                              }));
                            }}
                          >
                            <option value="">{t.family.selectChildPlaceholder}</option>
                            {guardianChildren.map((child) => (
                              <option key={child.childId} value={child.childId}>
                                {child.fullName}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={busy || !hasLinkChange}
                            onClick={() =>
                              void handleLinkDevice(device, selectedLink || null)
                            }
                          >
                            <Link2 size={14} />
                            {device.childId ? t.family.saveLinkBtn : t.family.linkDeviceBtn}
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            disabled={busy}
                            onClick={() => void handleRevokeDevice(device)}
                          >
                            {t.family.revokeDevice}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {activeTab === 'access' && (
        <div className="two-col-grid">
          <section className="panel">
            <div className="panel-header">
              <h2>{t.family.inviteParent}</h2>
              <UserPlus size={18} color="#1A73E8" />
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
              <Shield size={18} color="#1A73E8" />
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
              <Phone size={18} color="#1A73E8" />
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
    </>
  );
}
