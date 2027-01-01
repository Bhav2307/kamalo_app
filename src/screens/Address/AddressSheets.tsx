import React, {useCallback, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Badge, Button, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, FormField, Skeleton} from '../../components/molecules';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {createAddress, getAddressBook, makeDefaultAddress, removeAddress, updateAddress} from '../../features/address/api';
import type {AddressBook, Delivery, SavedAddress} from '../../features/address/types';
import {useAppSelector, useToast} from '../../hooks';
import type {RootParams, ScreenProps} from '../../navigation/types';
import {ApiError} from '../../services/apiClient';
import {size, space} from '../../theme';
import {digits} from '../../utils/format';
import {isMobile, isPinCode, messages} from '../../utils/validators';

/** What a person wrote, so it is never translated. */
export const AddressLines = ({address: a}: {address: Delivery}) => (
  <>
    <Text raw variant="bodyBold">{a.name}</Text>
    <Text raw color="muted">{`${a.address}, ${a.city}, ${a.state} - ${a.pincode}`}</Text>
    <Text raw color="muted">{a.phone}</Text>
  </>
);
/** Back to the payment, which keeps its own params. */
const chosen = (address: SavedAddress) => ({address} as RootParams['Payment']);

/** The address book. With `pick` it was opened from a payment, and the chosen address goes back there. */
export const AddressesSheet = ({navigation, route}: ScreenProps<'Addresses'>) => {
  const pick = !!route.params?.pick;
  const [book, setBook] = useState<AddressBook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setError(null);
    try {setBook(await getAddressBook());} catch (e) {setError((e as Error).message);}
  }, []);
  // Also when the user comes back from the form.
  useFocusEffect(useCallback(() => {load();}, [load]));
  const change = async (call: () => Promise<unknown>) => {
    setBusy(true); setFailure(null);
    try {await call();} catch (e) {setFailure((e as Error).message);}
    // Also after an error: the answer may be lost, and the list shows what is true now.
    await load();
    setAsked(null); setBusy(false);
  };
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">{pick ? 'Choose a delivery address' : 'Delivery addresses'}</Text>
      {pick ? null : <Text variant="small" color="muted">Gold and silver coins have their own addresses, in Digital Gold.</Text>}
      {failure ? <Text color="bad">{failure}</Text> : null}
      {error ? <ErrorState title="Could not load the addresses" text={error} onRetry={load} /> : null}
      {book?.items.map(a => (
        <Card key={a.id}>
          {a.label || a.isDefault ? <View style={styles.tags}>{a.label ? <Badge label={a.label} tone="violet" /> : null}{a.isDefault ? <Badge label="Default" tone="amber" /> : null}</View> : null}
          <AddressLines address={a} />
          {asked === a.id ? (
            <><Text>Delete this address?</Text><Button small label="Yes, delete" loading={busy} onPress={() => change(() => removeAddress(a.id))} /><Button small variant="link" label="Keep it" disabled={busy} onPress={() => setAsked(null)} /></>
          ) : (
            <>
              {pick ? <Button small label="Deliver here" disabled={busy} onPress={() => navigation.popTo('Payment', chosen(a), {merge: true})} /> : null}
              <View style={styles.tags}>
                <Button small variant="link" label="Edit" disabled={busy} onPress={() => navigation.navigate('AddressForm', {address: a, pick})} />
                {a.isDefault ? null : <Button small variant="link" label="Make default" disabled={busy} onPress={() => change(() => makeDefaultAddress(a.id))} />}
                <Button small variant="link" icon="trash" label="Delete" disabled={busy} onPress={() => setAsked(a.id)} />
              </View>
            </>
          )}
        </Card>
      ))}
      {book ? (book.items.length ? null : <EmptyState text="No addresses yet." />) : error ? null : <Skeleton height={size.hero} />}
      {book && book.items.length < book.max ? <Button label="Add address" icon="plus" disabled={busy} onPress={() => navigation.navigate('AddressForm', {pick})} /> : null}
      {book && book.items.length >= book.max ? <Text color="muted" center>You can save up to {book.max} addresses. Delete one to add another.</Text> : null}
    </SheetLayout>
  );
};

const LABELS = ['Home', 'Work', 'Other'];
type Field = Exclude<keyof Delivery, 'label'>;
const tidy = (v: string) => v.trim().replace(/\s+/g, ' ');
const problems = (f: Delivery): Partial<Record<Field, string>> => ({
  ...(f.name ? {} : {name: messages.name}), ...(isMobile(f.phone) ? {} : {phone: messages.mobile}), ...(f.address ? {} : {address: messages.fullAddress}),
  ...(f.city ? {} : {city: messages.city}), ...(f.state ? {} : {state: messages.deliveryState}), ...(isPinCode(f.pincode) ? {} : {pincode: messages.pinCode}),
});

/** Adds an address, or changes `address`. `prefill` is the address of the last order, which was never saved. */
export const AddressFormSheet = ({navigation, route}: ScreenProps<'AddressForm'>) => {
  const {address: old, prefill, pick} = route.params ?? {};
  const toast = useToast();
  const user = useAppSelector(s => s.auth);
  const [form, setForm] = useState<Delivery>(() => {
    const {label, name, phone, address, city, state, pincode} = old ?? prefill ?? {label: '', name: user.name, phone: user.phone, address: '', city: '', state: '', pincode: ''};
    return {label: label || (old ? '' : LABELS[0]), name, phone: digits(phone).slice(-10), address, city, state, pincode};
  });
  const [errors, setErrors] = useState<Partial<Record<Field | 'form', string>>>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof Delivery) => (v: string) => {setForm(f => ({...f, [key]: key === 'phone' || key === 'pincode' ? digits(v) : v})); setErrors({});};
  const save = async () => {
    const f = {...form, name: tidy(form.name), address: tidy(form.address), city: tidy(form.city), state: tidy(form.state)};
    const found = problems(f);
    setErrors(found);
    if (Object.keys(found).length) {return;}
    setBusy(true);
    try {
      const saved = old ? await updateAddress(old, f) : await createAddress(f);
      toast('Address saved');
      if (pick) {navigation.popTo('Payment', chosen(saved), {merge: true});} else {navigation.goBack();}
    } catch (e) {
      const field = e instanceof ApiError ? (e.data as {field?: unknown} | null | undefined)?.field : undefined;
      setErrors({[typeof field === 'string' && field !== 'label' && field in form ? field : 'form']: (e as Error).message});
    }
    setBusy(false);
  };
  const input = (key: Field) => ({value: form[key], error: errors[key], editable: !busy, onChangeText: set(key)});
  return (
    <SheetLayout onClose={() => {if (!busy) {navigation.goBack();}}}>
      <Text variant="h3">{old ? 'Edit address' : 'Add address'}</Text>
      <ChipRow scroll={false} options={form.label && !LABELS.includes(form.label) ? [form.label, ...LABELS] : LABELS} value={form.label} onChange={set('label')} />
      <FormField label="Name" maxLength={80} {...input('name')} />
      <FormField label="Mobile number" keyboardType="number-pad" maxLength={10} {...input('phone')} />
      <FormField label="Full address" multiline maxLength={200} {...input('address')} />
      <FormField label="City" maxLength={60} {...input('city')} />
      <FormField label="State" maxLength={60} {...input('state')} />
      <FormField label="PIN code" keyboardType="number-pad" maxLength={6} {...input('pincode')} />
      {errors.form ? <Text color="bad">{errors.form}</Text> : null}
      <Button label="Save address" loading={busy} onPress={save} />
    </SheetLayout>
  );
};
const styles = StyleSheet.create({tags: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm}});
