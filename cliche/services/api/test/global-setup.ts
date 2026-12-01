import { resetTestDatabase } from '@cliche/database/testing'

export default async function setup() {
  await resetTestDatabase()
}
