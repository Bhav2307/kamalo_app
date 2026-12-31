import React, {useState} from 'react';
import {Button, Text} from '../../components/atoms';
import {Card, FormField, Row} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {physicalStatus, selectPhysical} from '../../features/card/selectors';
import {loadPrepaid, orderPhysicalCard} from '../../features/card/thunks';
import type {DeliveryAddress} from '../../features/card/types';
import {useAppDispatch, useAppSelector} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {money} from '../../utils/format';
import {isPinCode, messages} from '../../utils/validators';

type Field = keyof DeliveryAddress;
const FIELDS: [Field, string][] = [['address1', 'Address'], ['city', 'City'], ['state', 'State'], ['zip_code', 'PIN code']];

/** The order form, or the order once there is one. An order that is not confirmed yet is never offered again. */
export const CardPhysicalScreen = ({navigation}: ScreenProps<'CardPhysical'>) => {
  const dispatch = useAppDispatch();
  const physical = useAppSelector(selectPhysical);
  const [form, setForm] = useState<DeliveryAddress>({address1: '', city: '', state: '', zip_code: ''});
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [busy, setBusy] = useState(false);
  const set = (key: Field) => (v: string) => {setForm(f => ({...f, [key]: key === 'zip_code' ? v.replace(/\D/g, '') : v})); setErrors({});};
  const order = async () => {
    const address = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as unknown as DeliveryAddress;
    const found: Partial<Record<string, string>> = {};
    FIELDS.forEach(([key, label]) => {if (!address[key]) {found[key] = `Enter: ${label}`;}});
    if (address.zip_code && !isPinCode(address.zip_code)) {found.zip_code = messages.pinCode;}
    setErrors(found);
    if (busy || Object.keys(found).length) {return;}
    setBusy(true);
    const res = await dispatch(orderPhysicalCard(address));
    setBusy(false);
    if (orderPhysicalCard.fulfilled.match(res)) {return;}
    const {field, message = messages.unknown} = res.payload ?? {};
    setErrors({[field && field in form ? field : 'form']: message});
  };
  /** An order that failed is gone from the server's answer, and the form comes back. */
  const check = async () => {
    setBusy(true);
    setErrors({});
    const res = await dispatch(loadPrepaid());
    setBusy(false);
    if (loadPrepaid.rejected.match(res)) {setErrors({form: res.error.message ?? messages.unknown});} else if (!res.payload.physical) {setErrors({form: messages.physicalFailed});}
  };
  return (
    <ScreenLayout title="Physical card" onBack={() => navigation.goBack()}>
      {physical ? (
        <>
          <Card>
            <Text variant="h3">{physical.status === 'PENDING' ? 'We are confirming your order' : 'Your physical card is ordered'}</Text>
            {physical.status === 'PENDING' ? <Text color="muted">The card partner has not confirmed it yet. You do not need to order again.</Text> : null}
            <Row label="Status" value={physicalStatus(physical)} />
            {physical.orderNo ? <Row label="Order number" value={physical.orderNo} /> : null}
            {physical.tracking ? <Row label="Tracking number" value={physical.tracking} /> : null}
            {physical.fee ? <Row label="Card fee" value={money(physical.fee)} /> : null}
          </Card>
          {errors.form ? <Text color="bad">{errors.form}</Text> : null}
          {physical.status === 'PENDING' ? <Button variant="ghost" label="Check again" loading={busy} onPress={check} /> : null}
        </>
      ) : (
        <>
          <Text color="muted">Where should we send your card?</Text>
          {FIELDS.map(([key, label]) => (
            <FormField key={key} label={label} editable={!busy} value={form[key]} error={errors[key]} onChangeText={set(key)} {...(key === 'zip_code' ? {keyboardType: 'number-pad' as const, maxLength: 6} : {})} />
          ))}
          <Text variant="small" color="muted">Our card partner Zokudo may charge a fee for the physical card.</Text>
          {errors.form ? <Text color="bad">{errors.form}</Text> : null}
          <Button label="Order card" loading={busy} onPress={order} />
        </>
      )}
    </ScreenLayout>
  );
};
