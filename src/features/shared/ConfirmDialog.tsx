import styles from './DetailPage.module.css'

type Props = {
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = '取消',
  danger = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className={styles.dialogCard}>
        <h2 id="confirm-title">{title}</h2>
        <p>{message}</p>
        <div className={styles.actions}>
          <button className={styles.secondary} type="button" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button className={danger ? styles.danger : styles.primary} type="button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
