import type { CommunicationReadProtocol } from "@/lib/communications/read-protocol"
import type { ClientConversation, CommunicationAttachment, CommunicationPerson, CommunicationSticker } from "@/lib/communications/types"
import type { MessageQuote } from "@/lib/communications/message-quotes"

export type WorkspaceTeamKind = "admins" | "maintenance" | "custom" | "relationship"

export type WorkspaceTeamResponsibility = {
    serviceId: string
    serviceName: string
    userId: string
}

export type WorkspaceTeam = {
    id: string
    name: string
    kind: WorkspaceTeamKind
    archivedAt: string | null
    memberIds: string[]
    responsibilities: WorkspaceTeamResponsibility[]
    maintenanceResponsibilities: Array<{ category: string; userId: string }>
}

export type NativeMessage = {
    id: string
    clientRequestId: string | null
    conversationId: string
    senderUserId: string
    senderWorkspaceRole: "owner" | "admin" | "staff" | null
    body: string
    replyToMessageId: string | null
    quote?: MessageQuote | null
    attachment: CommunicationAttachment | null
    createdAt: string
    editedAt: string | null
}

export type NativeReaction = {
    id: string
    conversationId: string
    messageId: string
    reactorUserId: string
    emoji: string
    updatedAt: string
}

export type NativeReadCursor = {
    conversationId: string
    userId: string
    lastReadMessageId: string | null
    lastReadAt: string
}

export type NativeConversation = {
    previewState?: "loading" | "ready"
    previewMessage?: NativeMessage | null
    latestMessageAt?: string | null
    cursorDeviceId?: string | null
    cursorKnown?: true
    deviceCursor?: { lastReadAt: string; lastReadMessageId: string | null } | null
    id: string
    kind: "direct" | "team" | "lead"
    /** A lead's text conversation (docs/comms-leads.md): who they are and whether they can be texted. */
    lead?: { id: string; href: string; firstName: string; tag: string | null; tagTone: string | null; stageLabel: string; canText: boolean; /** The client whose customer this lead is; null or absent for the workspace's own leads. Words on the row only. */ client?: string | null }
    system?: boolean
    teamId: string | null
    title: string
    subtitle: string
    avatarSrc: string | null
    memberIds: string[]
    archived: boolean
    canWrite: boolean
    pinnedMessageId: string | null
    updatedAt: string
    messages: NativeMessage[]
    messageWindowStart?: string | null
    unreadMessages?: Array<{ id: string; senderUserId: string; createdAt: string }>
}

export type WorkspaceCommunicationConversation =
    | (ClientConversation & { kind: "client" })
    | NativeConversation

export type NativeCommunicationsBootstrap = {
    readProtocol?: CommunicationReadProtocol
    progressivePreviews?: boolean
    deviceId?: string | null
    workspaceId: string
    workspaceSlug: string
    currentUser: CommunicationPerson
    people: CommunicationPerson[]
    formerPeople: CommunicationPerson[]
    conversations: NativeConversation[]
    teams: WorkspaceTeam[]
    reactions: NativeReaction[]
    readCursors: NativeReadCursor[]
    stickers: CommunicationSticker[]
    services: Array<{ id: string; name: string }>
    maintenanceCategories: Array<{ key: string; label: string }>
    canManageTeams: boolean
    isOwner: boolean
    currentUserRole: "owner" | "admin" | "staff"
    requestedConversationId: string | null
    requestedDmUserId: string | null
    schemaReady: boolean
}
