import React, {useCallback, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {Button, Text} from '../../components/atoms';
import {Card, EmptyState, ErrorState, FormField, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {addAddress, deleteAddress, getAddresses} from '../../features/digitalGold/api';
import type {Address} from '../../features/digitalGold/types';
import {useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {ApiError} from '../../services/apiClient';
import {digits} from '../../utils/format';
import {isDeliveryAddress, isDeliveryName, isMobile, isPinCode, messages} from '../../utils/validators';

export const MAX_ADDRESSES = 10;
export const addressLine = (a: Omit<Address, 'id'>): string => `${a.address} - ${a.pincode}`;

/** Read again on every return, because the user may have added one. */
export const useAddresses = () => {
  const [items, setItems] = useState<Address[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {setItems(await getAddresses());} catch (e) {setError((e as Error).message);}
  }, []);
  useFocusEffect(useCallback(() => {load();}, [load]));
  return {items, error, load};
};

export const GoldAddressesScreen = ({navigation}: ScreenProps<'GoldAddresses'>) => {
  const {items, error, load} = useAddresses();
  const [asked, setAsked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const remove = async (id: string) => {
    setBusy(true);
    setFailure(null);
    try {await deleteAddress(id);} catch (e) {setFailure((e as Error).message);}
    // Also after an error: the answer may be lost, and the list shows what is true now.
    await load();
    setAsked(null);
    setBusy(false);
  };
  return (
    <ScreenLayout title="Delivery addresses" onBack={() => navigation.goBack()}>
      {failure ? <Text color="bad">{failure}</Text> : null}
      {error ? <ErrorState title="Could not load the addresses" text={error} onRetry={load} /> : null}
      {items?.map(a => (
        <Card key={a.id}>
          <Text raw variant="bodyBold">{a.name}</Text>
          <Text raw color="muted">{addressLine(a)}</Text>
          <Text raw color="muted">{a.phone}</Text>
          {asked === a.id ? (
            <><Text>Delete this address?</Text><Button small label="Yes, delete" loading={busy} onPress={() => remove(a.id)} /><Button small variant="link" label="Keep it" disabled={busy} onPress={() => setAsked(null)} /></>
          ) : <Button small variant="link" icon="trash" label="Delete" disabled={busy} onPress={() => setAsked(a.id)} />}
        </Card>
      ))}
      {items ? (items.length ? null : <EmptyState text="No addresses yet." />) : error ? null : <Skeleton />}
      {items && items.length < MAX_ADDRESSES ? <Button label="Add address" icon="plus" onPress={() => navigation.navigate('GoldAddressForm')} /> : null}
      {items && items.length >= MAX_ADDRESSES ? <Text color="muted" center>You can save up to {MAX_ADDRESSES} addresses. Delete one to add another.</Text> : null}
    </ScreenLayout>
  );
};

type Fields = 'name' | 'phone' | 'address' | 'pincode';
export const GoldAddressFormScreen = ({navigation}: ScreenProps<'GoldAddressForm'>) => {
  const toast = useToast();
  const {name, phone} = useAppSelector(s => s.auth);
  const [form, setForm] = useState<Record<Fields, string>>({name, phone: digits(phone).slice(-10), address: '', pincode: ''});
  const [errors, setErrors] = useState<Partial<Record<Fields | 'form', string>>>({});
  const [busy, setBusy] = useState(false);
  const set = (key: Fields) => (v: string) => {setForm(f => ({...f, [key]: key === 'phone' || key === 'pincode' ? digits(v) : v})); setErrors({});};
  const save = async () => {
    const f = {...form, name: form.name.trim(), address: form.address.trim().replace(/\s+/g, ' ')};
    const found: typeof errors = {
      ...(isDeliveryName(f.name) ? {} : {name: messages.deliveryName}),
      ...(isMobile(f.phone) ? {} : {phone: messages.mobile}),
      ...(isDeliveryAddress(f.address) ? {} : {address: messages.deliveryAddress}),
      ...(isPinCode(f.pincode) ? {} : {pincode: messages.pinCode}),
    };
    setErrors(found);
    if (Object.keys(found).length) {return;}
    setBusy(true);
    try {
      await addAddress(f);
      toast('Address saved');
      navigation.goBack();
    } catch (e) {
      const field = e instanceof ApiError ? (e.data as {field?: unknown} | null | undefined)?.field : undefined;
      setErrors({[typeof field === 'string' && field in form ? field : 'form']: (e as Error).message});
    }
    setBusy(false);
  };
  return (
    <ScreenLayout title="Add address" onBack={() => navigation.goBack()}>
      <FormField label="Name" value={form.name} error={errors.name} editable={!busy} onChangeText={set('name')} />
      <FormField label="Mobile number" keyboardType="number-pad" maxLength={10} value={form.phone} error={errors.phone} editable={!busy} onChangeText={set('phone')} />
      <FormField label="Full address" multiline maxLength={100} value={form.address} error={errors.address} editable={!busy} onChangeText={set('address')} />
      <FormField label="PIN code" keyboardType="number-pad" maxLength={6} value={form.pincode} error={errors.pincode} editable={!busy} onChangeText={set('pincode')} />
      {errors.form ? <Text color="bad">{errors.form}</Text> : null}
      <Button label="Save address" loading={busy} onPress={save} />
    </ScreenLayout>
  );
};
