// Use the server's canonical tree, ID and version for the next preview/edit.
export function withSavedTemplate(items, saved) {
  return [...items.filter(item => item._id !== saved._id), saved]
    .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
}
