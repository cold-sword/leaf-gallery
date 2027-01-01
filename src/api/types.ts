import type { paths } from './schema'

type Json<T> = T extends { content: { 'application/json': infer J } } ? J : never
type Ok<P extends keyof paths, S extends number = 200> =
  paths[P] extends { get: { responses: infer R } } ? (S extends keyof R ? Json<R[S]> : never) : never

export type Bootstrap = Ok<'/bootstrap'>
export type User = NonNullable<Bootstrap['user']>
export type Photo = Ok<'/photos'>['data'][number]
export type PhotoDetail = Ok<'/photos/{key}'>
export type Album = Ok<'/albums'>['data'][number]
export type Share = Ok<'/shares'>['data'][number]
export type ExplorePhoto = Ok<'/public/explore'>['data'][number]
export type ExploreDetail = Ok<'/public/explore/photos/{key}'>
export type SharedPhoto = Ok<'/public/shares/{slug}'>['data'][number]
export type SharedDetail = Ok<'/public/shares/{slug}/photos/{key}'>
export type AiSuggestion = Ok<'/ai-tasks'>['data'][number]
export type Conversation = Ok<'/ai/conversations/{key}'>
export type ChatMessage = Conversation['messages'][number]
export type ChatPlan = NonNullable<ChatMessage['plan']>
export type Uploaded = paths['/photos']['post']['responses'][201]['content']['application/json']
export type PhotoSort = NonNullable<NonNullable<paths['/photos']['get']['parameters']['query']>['sort']>

/** 图片墙和查看器用到的公共字段 */
export type GridPhoto = Pick<Photo, 'key' | 'name' | 'width' | 'height' | 'color' | 'thumbnail' | 'is_animated' | 'size'>
