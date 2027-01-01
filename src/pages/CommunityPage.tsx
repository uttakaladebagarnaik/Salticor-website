import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Flag,
  FolderGit2,
  Heart,
  MessageSquare,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react'
import '../styles/eventsPlatform.css'
import { foundingMembers } from '../data/members'
import {
  loadCommunityState,
  makeCommId,
  saveCommunityState,
  type CommunityPostType,
  type CommunityState,
} from '../lib/communityStore'

export type CommunityMode =
  | 'home'
  | 'feed'
  | 'explore'
  | 'groups'
  | 'group-detail'
  | 'projects'
  | 'members'
  | 'member-detail'
  | 'notifications'
  | 'settings'

export function CommunityPage({ mode }: { mode: CommunityMode }) {
  const { groupSlug, memberId } = useParams<{ groupSlug?: string; memberId?: string }>()
  const [state, setState] = useState<CommunityState>(() => loadCommunityState())
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')

  // Post composer
  const [postTitle, setPostTitle] = useState('')
  const [postBody, setPostBody] = useState('')
  const [postType, setPostType] = useState<CommunityPostType>('text')
  const [postVis, setPostVis] = useState<'public' | 'members_only'>('public')
  const [postUrl, setPostUrl] = useState('')

  // Project composer
  const [projTitle, setProjTitle] = useState('')
  const [projSummary, setProjSummary] = useState('')
  const [projSkills, setProjSkills] = useState('')
  const [projRepo, setProjRepo] = useState('')

  // Comment drafts
  const [commentText, setCommentText] = useState<Record<string, string>>({})

  // Privacy settings (local draft)
  const [profileVis, setProfileVis] = useState<'public' | 'members_only' | 'private'>('public')
  const [allowContact, setAllowContact] = useState(true)

  const update = (next: CommunityState, msg?: string) => {
    saveCommunityState(next)
    setState(next)
    if (msg) setNotice(msg)
  }

  const createPost = (e: FormEvent) => {
    e.preventDefault()
    if (!postTitle.trim() || !postBody.trim()) return
    const next: CommunityState = {
      ...state,
      posts: [
        {
          id: makeCommId('pst'),
          authorLabel: 'Community Draft Author',
          authorId: 'local-draft',
          postType,
          visibility: postVis,
          groupSlug: groupSlug || '',
          title: postTitle.trim(),
          body: postBody.trim(),
          externalUrl: postUrl.trim(),
          likes: 0,
          bookmarked: false,
          moderationStatus: 'visible',
          createdAt: Date.now(),
        },
        ...state.posts,
      ],
      notifications: [
        {
          id: makeCommId('ntf'),
          category: 'Community',
          message: `Draft post "${postTitle.trim()}" saved locally pending backend sign-in.`,
          isRead: false,
          emailStatus: 'in_app_only',
          createdAt: Date.now(),
        },
        ...state.notifications,
      ],
    }
    setPostTitle(''); setPostBody(''); setPostUrl('')
    update(next, 'Post saved in local draft view. Authenticated publishing uses Supabase RLS once migration 202701010004 is applied.')
  }

  const addComment = (postId: string) => {
    const body = (commentText[postId] || '').trim()
    if (!body) return
    update({
      ...state,
      comments: [
        ...state.comments,
        { id: makeCommId('cmt'), postId, authorLabel: 'Community Reader', body, createdAt: Date.now() },
      ],
    })
    setCommentText(prev => ({ ...prev, [postId]: '' }))
  }

  const reportPost = (postId: string) => {
    update({
      ...state,
      reports: [
        {
          id: makeCommId('rpt'),
          targetType: 'post',
          targetId: postId,
          reason: 'Reported by community member for review',
          status: 'open',
          createdAt: Date.now(),
        },
        ...state.reports,
      ],
    }, 'Post flagged for moderation review.')
  }

  const createCollabProject = (e: FormEvent) => {
    e.preventDefault()
    if (!projTitle.trim() || !projSummary.trim()) return
    const next: CommunityState = {
      ...state,
      collabProjects: [
        {
          id: makeCommId('cpr'),
          title: projTitle.trim(),
          ownerLabel: 'Draft Owner',
          summary: projSummary.trim(),
          requiredSkills: projSkills.split(',').map(s => s.trim()).filter(Boolean),
          repoUrl: projRepo.trim(),
          demoUrl: '',
          status: 'looking_for_team',
          visibility: 'public',
          promotedLabsCode: '',
          applicants: [],
          createdAt: Date.now(),
        },
        ...state.collabProjects,
      ],
    }
    setProjTitle(''); setProjSummary(''); setProjSkills(''); setProjRepo('')
    update(next, 'Collaboration project draft added. Use SALTICOR Labs (/labs/workspace) if it becomes a paid client project.')
  }

  const visiblePosts = state.posts.filter(p => {
    if (p.moderationStatus !== 'visible') return false
    if (groupSlug && p.groupSlug !== groupSlug) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      return p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q)
    }
    return true
  })

  return (
    <div className="ev-shell">
      <div className="ev-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <Link to="/community" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>
            <ArrowLeft size={14} /> Community
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/community/feed" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Feed</Link>
            <Link to="/community/groups" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Groups</Link>
            <Link to="/community/projects" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Collaborate</Link>
            <Link to="/community/members" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Members</Link>
            <Link to="/community/notifications" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>
              <Bell size={13} /> ({state.notifications.filter(n => !n.isRead).length})
            </Link>
            <Link to="/ambassadors" className="ev-btn ev-btn-cyan" style={{ padding: '6px 12px' }}>Ambassadors</Link>
            <Link to="/innovation" className="ev-btn ev-btn-primary" style={{ padding: '6px 12px' }}>Innovation Lab</Link>
          </div>
        </div>

        {notice && (
          <div className="ev-panel" style={{ padding: '10px 14px', borderColor: '#00D5FF', marginBottom: 14, fontSize: 13 }}>
            {notice}
          </div>
        )}

        {mode === 'home' && (
          <>
            <section className="ev-hero">
              <div className="ev-eyebrow"><Users size={14} /> SALTICOR COMMUNITY · STUDENT &amp; DEVELOPER NETWORK</div>
              <h1>Connect. Collaborate. <span>Build Together</span>.</h1>
              <p>
                A welcoming space for student developers, designers, researchers, and campus innovators to share honest progress, form teams, and solve real-world problems.
              </p>
              <div className="ev-actions">
                <Link to="/community/feed" className="ev-btn ev-btn-primary">Open Community Feed</Link>
                <Link to="/community/groups" className="ev-btn ev-btn-cyan">Explore Groups</Link>
                <Link to="/innovation" className="ev-btn ev-btn-ghost">Innovation Lab</Link>
              </div>
            </section>

            <div className="ev-stats" style={{ marginTop: 20 }}>
              <div className="ev-stat"><strong>{state.posts.length}</strong><span>Published Posts</span></div>
              <div className="ev-stat"><strong>{state.groups.length}</strong><span>Developer Groups</span></div>
              <div className="ev-stat"><strong>{state.collabProjects.length}</strong><span>Open Collaborations</span></div>
              <div className="ev-stat"><strong>{foundingMembers.length}</strong><span>Verified Core Team</span></div>
            </div>

            <div className="ev-panel" style={{ marginTop: 20, fontSize: 13, color: '#CBD5E1' }}>
              <div className="ev-eyebrow" style={{ marginBottom: 6 }}><ShieldCheck size={13} /> AUTHENTICITY RULE</div>
              Zero fabricated posts, fake engagement counters, or placeholder users are seeded. Practice XP, event competition points, community contributions, and verified professional skills remain strictly separate concepts.
            </div>
          </>
        )}

        {(mode === 'feed' || mode === 'explore' || mode === 'group-detail') && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <section className="ev-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>{groupSlug ? `Group: ${state.groups.find(g => g.slug === groupSlug)?.name || groupSlug}` : 'Community Discussions & Updates'}</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#070B14', border: '1px solid #223047', borderRadius: 8, padding: '6px 10px' }}>
                  <Search size={14} color="#94A3B8" />
                  <input
                    style={{ background: 'transparent', border: 'none', color: '#F8FAFC', outline: 'none', fontSize: 13 }}
                    placeholder="Search posts..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <form onSubmit={createPost} className="ev-grid" style={{ gap: 10 }}>
                <div className="ev-grid ev-grid-2" style={{ gap: 10 }}>
                  <input className="ev-input" placeholder="Post title *" value={postTitle} onChange={e => setPostTitle(e.target.value)} required />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <select className="ev-select" value={postType} onChange={e => setPostType(e.target.value as CommunityPostType)}>
                      <option value="text">Discussion</option>
                      <option value="question">Q&amp;A Question</option>
                      <option value="project_showcase">Project Showcase</option>
                      <option value="resource">Learning Resource</option>
                      <option value="link">Link</option>
                      <option value="event_announcement">Event Announcement</option>
                    </select>
                    <select className="ev-select" value={postVis} onChange={e => setPostVis(e.target.value as 'public' | 'members_only')}>
                      <option value="public">Public</option>
                      <option value="members_only">Members Only</option>
                    </select>
                  </div>
                </div>
                <textarea className="ev-textarea" rows={2} placeholder="Share a question, technical update, or useful resource..." value={postBody} onChange={e => setPostBody(e.target.value)} required />
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input className="ev-input" style={{ flex: 1, minWidth: 200 }} placeholder="Optional link (GitHub / demo / docs)" value={postUrl} onChange={e => setPostUrl(e.target.value)} />
                  <button type="submit" className="ev-btn ev-btn-primary"><Send size={14} /> Post Draft</button>
                </div>
              </form>
            </section>

            {visiblePosts.length === 0 ? (
              <div className="ev-empty">No community posts yet. Start the first real discussion above.</div>
            ) : (
              visiblePosts.map(p => {
                const postComments = state.comments.filter(c => c.postId === p.id)
                return (
                  <article key={p.id} className="ev-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <span className="ev-badge ev-badge-cyan">{p.postType.replace('_', ' ')}</span>
                        <span className="ev-badge" style={{ marginLeft: 6, background: '#1E293B', color: '#CBD5E1' }}>{p.visibility.replace('_', ' ')}</span>
                      </div>
                      <span style={{ fontSize: 12, color: '#94A3B8' }}>{p.authorLabel}</span>
                    </div>
                    <h3 style={{ margin: '10px 0 6px' }}>{p.title}</h3>
                    <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1', whiteSpace: 'pre-wrap' }}>{p.body}</p>
                    {p.externalUrl && (
                      <a href={p.externalUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 8, fontSize: 12, color: '#00D5FF' }}>
                        {p.externalUrl}
                      </a>
                    )}
                    <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                      <button type="button" className="ev-btn ev-btn-ghost" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => update({ ...state, posts: state.posts.map(x => x.id === p.id ? { ...x, likes: x.likes + 1 } : x) })}>
                        <Heart size={13} /> {p.likes}
                      </button>
                      <button type="button" className="ev-btn ev-btn-ghost" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => update({ ...state, posts: state.posts.map(x => x.id === p.id ? { ...x, bookmarked: !x.bookmarked } : x) })}>
                        <Bookmark size={13} /> {p.bookmarked ? 'Saved' : 'Save'}
                      </button>
                      <button type="button" className="ev-btn ev-btn-ghost" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => reportPost(p.id)}>
                        <Flag size={13} /> Report
                      </button>
                    </div>
                    <div style={{ marginTop: 12, borderTop: '1px solid #1E2B3E', paddingTop: 10 }}>
                      {postComments.map(c => (
                        <div key={c.id} style={{ fontSize: 12, color: '#CBD5E1', marginBottom: 6 }}>
                          <strong>{c.authorLabel}:</strong> {c.body}
                        </div>
                      ))}
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="ev-input"
                          style={{ padding: '6px 10px', fontSize: 12 }}
                          placeholder="Write a comment..."
                          value={commentText[p.id] || ''}
                          onChange={e => setCommentText(prev => ({ ...prev, [p.id]: e.target.value }))}
                        />
                        <button type="button" className="ev-btn ev-btn-cyan" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => addComment(p.id)}>
                          <MessageSquare size={12} /> Reply
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })
            )}
          </div>
        )}

        {mode === 'groups' && (
          <section>
            <h1 style={{ margin: '0 0 14px' }}>Developer Groups &amp; Collaboration Spaces</h1>
            <div className="ev-grid ev-grid-2" style={{ gap: 14 }}>
              {state.groups.map(g => (
                <article key={g.slug} className="ev-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="ev-badge ev-badge-cyan">{g.category}</span>
                    <span style={{ fontSize: 11, color: '#94A3B8' }}>{g.visibility.replace('_', ' ')}</span>
                  </div>
                  <h3>{g.name}</h3>
                  <p>{g.description}</p>
                  <div style={{ marginTop: 'auto', display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="ev-btn ev-btn-primary"
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => update({
                        ...state,
                        groups: state.groups.map(x => x.slug === g.slug ? { ...x, joined: !x.joined, memberCount: x.joined ? Math.max(0, x.memberCount - 1) : x.memberCount + 1 } : x),
                      })}
                    >
                      {g.joined ? 'Leave Group' : g.visibility === 'public' ? 'Join Group' : 'Request Access'}
                    </button>
                    <Link to={`/community/groups/${g.slug}`} className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }}>Open Space</Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {mode === 'projects' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <section className="ev-panel">
              <h2 style={{ margin: '0 0 10px' }}><FolderGit2 size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Project Collaboration Network</h2>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: '#94A3B8' }}>
                Post an idea and find teammates. When a project becomes a paid client build, promote it to <strong>SALTICOR Labs</strong> (<code>/labs/workspace</code>) instead of duplicating records.
              </p>
              <form onSubmit={createCollabProject} className="ev-grid" style={{ gap: 10 }}>
                <div className="ev-grid ev-grid-2" style={{ gap: 10 }}>
                  <input className="ev-input" placeholder="Project title *" value={projTitle} onChange={e => setProjTitle(e.target.value)} required />
                  <input className="ev-input" placeholder="Required skills (comma separated)" value={projSkills} onChange={e => setProjSkills(e.target.value)} />
                </div>
                <textarea className="ev-textarea" rows={2} placeholder="Describe the project & roles needed *" value={projSummary} onChange={e => setProjSummary(e.target.value)} required />
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <input className="ev-input" style={{ flex: 1 }} placeholder="GitHub repo URL (optional)" value={projRepo} onChange={e => setProjRepo(e.target.value)} />
                  <button type="submit" className="ev-btn ev-btn-primary"><Plus size={14} /> Publish Idea</button>
                </div>
              </form>
            </section>
            {state.collabProjects.length === 0 ? (
              <div className="ev-empty">No collaboration projects posted yet.</div>
            ) : (
              <div className="ev-grid ev-grid-2" style={{ gap: 14 }}>
                {state.collabProjects.map(cp => (
                  <article key={cp.id} className="ev-card">
                    <span className="ev-badge ev-badge-cyan">{cp.status.replace(/_/g, ' ')}</span>
                    <h3>{cp.title}</h3>
                    <p>{cp.summary}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                      {cp.requiredSkills.map(s => <span key={s} className="ev-badge" style={{ background: '#1E293B', color: '#E2E8F0' }}>{s}</span>)}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {mode === 'members' && (
          <section>
            <h1 style={{ margin: '0 0 12px' }}>Verified Core Team Profiles</h1>
            <div className="ev-grid ev-grid-2" style={{ gap: 14 }}>
              {foundingMembers.map(m => (
                <article key={m.id} className="ev-panel" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <img src={m.photo} alt={m.name} style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', border: '1px solid #223047' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#00D5FF' }}>{m.id}</div>
                    <strong>{m.name}</strong>
                    <div style={{ fontSize: 12, color: '#94A3B8' }}>{m.designation}</div>
                  </div>
                  <Link to={`/community/members/${m.id}`} className="ev-btn ev-btn-ghost" style={{ padding: '6px 10px', fontSize: 12 }}>View</Link>
                </article>
              ))}
            </div>
          </section>
        )}

        {mode === 'member-detail' && (() => {
          const m = foundingMembers.find(x => x.id === memberId)
          if (!m) return <div className="ev-empty">Member profile not found or set to private.</div>
          return (
            <section className="ev-panel">
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                <img src={m.photo} alt={m.name} style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '2px solid #00D5FF' }} />
                <div>
                  <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#00D5FF' }}>{m.id} · Verified Core Member</div>
                  <h1 style={{ margin: '4px 0' }}>{m.name}</h1>
                  <div style={{ color: '#94A3B8', fontSize: 13 }}>{m.designation}</div>
                </div>
              </div>
              <p style={{ color: '#CBD5E1', marginTop: 14, fontSize: 14 }}>{m.bio}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {m.interests.map(i => <span key={i} className="ev-badge ev-badge-cyan">{i}</span>)}
              </div>
              <p style={{ marginTop: 12, fontSize: 11, color: '#64748B' }}>
                Note: Interests listed above are profile-declared areas. Verified assessments are tracked separately on individual credential records.
              </p>
            </section>
          )
        })()}

        {mode === 'notifications' && (
          <section className="ev-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h1 style={{ margin: 0, fontSize: 22 }}><Bell size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Notifications</h1>
              <button
                type="button"
                className="ev-btn ev-btn-ghost"
                style={{ padding: '5px 10px', fontSize: 12 }}
                onClick={() => update({ ...state, notifications: state.notifications.map(n => ({ ...n, isRead: true })) })}
              >
                Mark all read
              </button>
            </div>
            {state.notifications.length === 0 ? (
              <div className="ev-empty">No notifications yet.</div>
            ) : (
              <div className="ev-grid" style={{ gap: 8 }}>
                {state.notifications.map(n => (
                  <div key={n.id} style={{ border: '1px solid #223047', borderRadius: 8, padding: 10, background: n.isRead ? '#070B14' : 'rgba(0,213,255,0.06)' }}>
                    <span className="ev-badge ev-badge-cyan">{n.category}</span>
                    <p style={{ margin: '6px 0 0', fontSize: 13, color: '#E2E8F0' }}>{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {mode === 'settings' && (
          <section className="ev-panel" style={{ maxWidth: 620 }}>
            <h1 style={{ margin: '0 0 12px', fontSize: 22 }}><Settings size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Community Privacy Settings</h1>
            <div className="ev-grid" style={{ gap: 12 }}>
              <label className="ev-field">Profile Visibility
                <select className="ev-select" value={profileVis} onChange={e => setProfileVis(e.target.value as typeof profileVis)}>
                  <option value="public">Public Profile</option>
                  <option value="members_only">Members Only</option>
                  <option value="private">Private Profile</option>
                </select>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#CBD5E1' }}>
                <input type="checkbox" checked={allowContact} onChange={e => setAllowContact(e.target.checked)} />
                Allow verified members to contact me about collaborations
              </label>
              <p style={{ margin: 0, fontSize: 12, color: '#94A3B8' }}>
                Privacy preferences persist in Supabase once authenticated with the migration applied.
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
