
  const registration = await fetch(`${origin}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Test user',
      // @if email
      email: `${unique()}@example.com`,
      // @end
      // @if phone
      phone: `+999${String(uniqueNumber()).padStart(9, '0')}`,
      // @end
      // @if password
      password: 'a long test password'
      // @end
    })
  })
  const { message, data } = (await registration.json()) as any
  if (!registration.ok) throw new Error(`Registering failed: ${message}\n${log}`)
  app.userId = data.user.id
  login = data.accessToken
    ? { authorization: `Bearer ${data.accessToken}` }
    : { cookie: registration.headers.get('set-cookie')!.split(';')[0]! }

