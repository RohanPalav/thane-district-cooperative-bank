import { useState } from "react";
import { Alert, Input, Modal, useAction } from "./ui";

export default function Confirm({ title, message, noteLabel, noteRequired, confirmLabel, danger, onClose, onConfirm }) {
  const [note, setNote] = useState("");
  const action = useAction();
  const go = async (e) => {
    e.preventDefault();
    const result = await action.run(() => onConfirm(note));
    if (result.ok) onClose();
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={go} className="space-y-4" noValidate>
        <p>{message}</p>
        {noteLabel && <Input label={noteLabel} as="textarea" value={note} onChange={(e) => setNote(e.target.value)} error={action.fields.note} required={noteRequired} />}
        <Alert error={action.error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="adm-btn adm-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className={`adm-btn ${danger ? "adm-btn-danger" : "adm-btn-primary"}`} disabled={action.busy}>{confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}
