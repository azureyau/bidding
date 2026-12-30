export async function confirmAddedBid(response) {
  const saved = await response.json().catch(() => null)
  if (response.status !== 201 || !saved?._id) {
    throw new Error('Save not confirmed. Check the bid list before retrying.')
  }
  return saved
}
