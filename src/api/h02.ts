import { api, newIdempotencyKey } from './client'
import { endpoints } from './endpoints'

export async function fetchDevices(signal?: AbortSignal): Promise<unknown> {
  const res = await api(endpoints.devices(), { signal })
  return res.json()
}

export async function createPairingCode(): Promise<unknown> {
  const res = await api(endpoints.pairingCodes(), {
    method: 'POST',
    idempotencyKey: newIdempotencyKey(),
    body: JSON.stringify({}),
  })
  return res.json()
}

export async function deleteDevice(id: string): Promise<void> {
  await api(endpoints.device(id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function confirmPrivacy(): Promise<unknown> {
  const res = await api(endpoints.privacyConfirmation(), {
    method: 'PUT',
    idempotencyKey: newIdempotencyKey(),
    body: JSON.stringify({}),
  })
  return res.json()
}

export async function deleteLearningRecord(type: string, id: string): Promise<void> {
  await api(endpoints.learningRecord(type, id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function deleteEnglishRecording(id: string): Promise<void> {
  await api(endpoints.englishRecording(id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function deleteIncompleteReasonContent(id: string): Promise<void> {
  await api(endpoints.incompleteContent(id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function deleteFamilyData(): Promise<void> {
  await api(endpoints.familyData(), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}
