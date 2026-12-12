export async function updateAccess(body) {
  const response = await fetch('/api/access', {
    method:'POST', credentials:'same-origin', redirect:'error',
    headers:{'Content-Type':'application/json','X-H5-Client':'fb'},
    body:JSON.stringify(body),
  })
  if (response.status !== 204) {
    throw new Error(response.status === 401 ? 'Incorrect password' : 'Access unavailable')
  }
}
