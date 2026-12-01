import { resetTestDatabase } from '@kliche/database/testing'

export default async function setup() {
  await resetTestDatabase()
}
