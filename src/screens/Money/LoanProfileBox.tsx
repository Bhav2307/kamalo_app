import React, {useState} from 'react';
import {Button, Text} from '../../components/atoms';
import {Card, ChipRow, FormField} from '../../components/molecules';
import {DateTimeField} from '../../components/organisms/DateTimePicker';
import {DOB_START} from '../../data/catalog';
import {saveProfileFields} from '../../features/auth/thunks';
import type {ProfilePatch} from '../../features/auth/types';
import {LoanForm} from '../../features/loans/types';
import {useAppDispatch} from '../../hooks';
import {fromIsoDate, isoDate} from '../../utils/format';
import {isEmail, messages} from '../../utils/validators';

const KEYS = ['name', 'email', 'dob', 'gender'];
/** What the box can ask for. */
export const missingOf = (form: LoanForm): string[] => (form.missing ?? []).filter(x => KEYS.includes(x));
/** The server does not take an application without these. */
export const profileBlocks = (form: LoanForm): boolean => missingOf(form).some(x => x === 'name' || x === 'email');

/** Asks only for what the profile lacks, and saves it there. */
export const LoanProfileBox = ({form, onUnsaved, onSaved}: {form: LoanForm; /** Something was filled in and is not saved yet. */ onUnsaved: (unsaved: boolean) => void; /** Loads the form again. */ onSaved: () => Promise<void>}) => {
  const dispatch = useAppDispatch();
  const [draft, setDraft] = useState<ProfilePatch>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const missing = missingOf(form);
  if (!missing.length) {return null;}
  const set = (part: ProfilePatch) => {
    const next = {...draft, ...part};
    setDraft(next); setError(null);
    onUnsaved(Object.values(next).some(v => !!v?.trim()));
  };
  const save = async () => {
    const patch = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim()]).filter(([k, v]) => v && missing.includes(k))) as ProfilePatch;
    const wrong = missing.includes('name') && !patch.name ? messages.name
      : (missing.includes('email') || patch.email) && !isEmail(patch.email ?? '') ? messages.email
      : !Object.keys(patch).length ? messages.profileEmpty : null;
    if (wrong) {setError(wrong); return;}
    setBusy(true); setError(null);
    try {
      await dispatch(saveProfileFields(patch));
      onUnsaved(false);
      await onSaved();
      setDraft({});
    } catch (e) {setError((e as Error).message || messages.unknown);} finally {setBusy(false);}
  };
  return (
    <Card>
      <Text variant="title">Complete your profile</Text>
      {missing.includes('name') ? <FormField label="Full name" editable={!busy} value={draft.name ?? ''} onChangeText={name => set({name})} /> : null}
      {missing.includes('email') ? <FormField label="Email" keyboardType="email-address" autoCapitalize="none" editable={!busy} value={draft.email ?? ''} onChangeText={email => set({email})} /> : null}
      {missing.includes('dob') ? <DateTimeField label="Date of birth" placeholder="Choose your date of birth" disabled={busy} value={fromIsoDate(draft.dob)} onChange={v => set({dob: isoDate(v)})} maximumDate={new Date()} initialDate={DOB_START} startView="year" /> : null}
      {missing.includes('gender') ? <><Text variant="small" color="muted">Gender</Text><ChipRow scroll={false} options={form.genders ?? []} value={draft.gender ?? ''} onChange={gender => {if (!busy) {set({gender});}}} /></> : null}
      {error ? <Text color="bad">{error}</Text> : null}
      <Button small label="Save" loading={busy} onPress={save} />
    </Card>
  );
};
