import { apiJson, newIdempotencyKey } from './client'
import { endpoints } from './endpoints'

export {
  confirmPrivacy,
  createPairingCode,
  deleteDevice,
  deleteEnglishRecording,
  deleteFamilyData,
  deleteLearningRecord,
  fetchDevices,
  fetchReminders,
} from './resources'

export async function deleteIncompleteReasonContent(id: string): Promise<void> {
  await apiJson(endpoints.incompleteContent(id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}
