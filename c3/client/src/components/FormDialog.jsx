import React, {useEffect, useRef} from 'react';

export function FormDialog({title, busy, onClose, children}) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="ss-dialog" ref={ref} aria-label={title}
    onCancel={event => {event.preventDefault(); if (!busy) onClose();}}>
    {children}
  </dialog>;
}
