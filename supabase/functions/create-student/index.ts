// Deploy with: supabase functions deploy create-student
// Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY as Supabase function secrets.
// The service-role key must NEVER be placed in VITE_ client environment variables.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('Missing authorization.')
    const url = Deno.env.get('SUPABASE_URL')!
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const callerClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } })
    const { data: { user: caller }, error: callerError } = await callerClient.auth.getUser()
    if (callerError || !caller) throw new Error('Please sign in.')
    const admin = createClient(url, serviceKey)
    const { data: staff } = await admin.from('profiles').select('role').eq('id', caller.id).single()
    if (!staff || !['admin','owner'].includes(staff.role)) {
      return new Response(JSON.stringify({ error: 'Only an admin or owner can create student accounts.' }), { status: 403, headers: { ...cors, 'Content-Type': 'application/json' } })
    }
    const body = await req.json()
    const { name, email, password, phone, seat_type, valid_from, valid_until } = body
    if (!name || !email || !password || password.length < 8) throw new Error('Name, email and an 8-character password are required.')
    if (!['Reserved','Non-Reserved'].includes(seat_type)) throw new Error('Choose a valid seat type.')
    const { data, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { name, phone: phone || '', seat_type, valid_from: valid_from || '', valid_until: valid_until || '' }
    })
    if (error) throw error
    return new Response(JSON.stringify({ user_id: data.user.id, message: 'Student created.' }), { status: 200, headers: { ...cors, 'Content-Type': 'application/json' } })
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message || 'Unexpected error.' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } })
  }
})