import React, { useState } from 'react';
import { Dialog, Portal, Button, TextInput } from 'react-native-paper';

export default function Addlist({ visible, onDismiss, onSave }) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>New List</Dialog.Title>
        <Dialog.Content>
          <TextInput
            label="Name"
            value={name}
            onChangeText={setName}
            style={{ marginBottom: 10 }}
          />
          <TextInput
            label="Create Date"
            value={date}
            onChangeText={setDate}
            placeholder="12/01/2568"
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancel</Button>
          <Button onPress={() => {
            onSave(name, date);
            setName('');
            setDate('');
            onDismiss();
          }}>Confirm</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
