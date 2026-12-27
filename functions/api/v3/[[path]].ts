import { proxy, type Env } from '../../_proxy'

export const onRequest: PagesFunction<Env> = ({ request, env }) => proxy(request, env)
