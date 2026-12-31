import React, {useState} from 'react';
import {Text} from '../../components/atoms';
import {Card, FormField} from '../../components/molecules';
import type {Contact} from '../../features/travel/types';
import {useAppSelector} from '../../hooks';
import {digits} from '../../utils/format';
import {isEmail, isMobile, messages} from '../../utils/validators';

export const tidy = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Where the ticket goes. It starts with the details of the user. */
export const useContact = () => {
  const user = useAppSelector(s => s.auth);
  const [email, setEmail] = useState(user.email);
  const [mobile, setMobile] = useState(digits(user.phone).slice(-10));
  const contact: Contact = {email: email.trim(), mobile};
  const errors = {email: isEmail(contact.email) ? null : messages.email, mobile: isMobile(mobile) ? null : messages.mobile};
  return {contact, valid: !errors.email && !errors.mobile, form: {email, mobile, errors, setEmail, setMobile}};
};
export const ContactCard = ({form: f, tried, busy, onEdit}: {form: ReturnType<typeof useContact>['form']; /** The user has tried to go on, so errors are shown. */ tried: boolean; busy: boolean; onEdit: () => void}) => (
  <Card>
    <Text variant="title">Contact details</Text>
    <FormField label="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={f.email} error={tried ? f.errors.email : null} editable={!busy} onChangeText={v => {f.setEmail(v); onEdit();}} />
    <FormField label="Mobile number" keyboardType="number-pad" maxLength={10} value={f.mobile} error={tried ? f.errors.mobile : null} editable={!busy} onChangeText={v => {f.setMobile(digits(v)); onEdit();}} />
  </Card>
);
