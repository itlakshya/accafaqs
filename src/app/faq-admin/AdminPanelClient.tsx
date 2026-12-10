'use client'

import { useState, useEffect, FormEvent, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'

interface FAQ {
    id: number
    category: string
    question: string
    answer: string
    imageUrl: string | null
    createdAt: string
}

type ToastType = 'success' | 'error'
interface ToastItem {
    id: number
    message: string
    type: ToastType
}

function notify(message: string, type: ToastType = 'success') {
    if (typeof window === 'undefined') return
    window.dispatchEvent(new CustomEvent('admin-toast', { detail: { message, type } }))
}

function Toaster() {
    const [toasts, setToasts] = useState<ToastItem[]>([])

    useEffect(() => {
        let nextId = 1
        function onToast(e: Event) {
            const { message, type } = (e as CustomEvent<{ message: string; type: ToastType }>).detail
            const id = nextId++ + Date.now()
            setToasts((t) => [...t, { id, message, type }])
            setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
        }
        window.addEventListener('admin-toast', onToast)
        return () => window.removeEventListener('admin-toast', onToast)
    }, [])

    return (
        <div className="toast-stack" role="status" aria-live="polite">
            {toasts.map((t) => (
                <div key={t.id} className={`toast toast-${t.type}`}>
                    <span className="toast-icon" aria-hidden="true">{t.type === 'success' ? '✓' : '!'}</span>
                    <span>{t.message}</span>
                    <button
                        type="button"
                        className="toast-close"
                        aria-label="Dismiss"
                        onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
                    >
                        ×
                    </button>
                </div>
            ))}
        </div>
    )
}

interface Category {
    id: number | null
    name: string
    count: number
}

const IconPlus = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>)
const IconList = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>)
const IconTag = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8Z" /><path d="M7 7h.01" /></svg>)
const IconEdit = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>)
const IconTrash = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>)

function isBlankHtml(html: string) {
    if (/<(img|ul|ol|table)\b/i.test(html)) return false
    return html.replace(/<[^>]*>|&nbsp;/g, '').trim() === ''
}

function RichEditor({
    value,
    onChange,
    multiline,
    placeholder,
    allowImage,
}: {
    value: string
    onChange: (v: string) => void
    multiline?: boolean
    placeholder?: string
    allowImage?: boolean
}) {
    const ref = useRef<HTMLDivElement>(null)
    const imageInputRef = useRef<HTMLInputElement>(null)
    const savedRange = useRef<Range | null>(null)
    const wrapRef = useRef<HTMLDivElement>(null)
    const [source, setSource] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [selImg, setSelImg] = useState<HTMLImageElement | null>(null)
    const [box, setBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null)

    function measure(img: HTMLImageElement | null) {
        const wrap = wrapRef.current
        if (!img || !wrap || !img.isConnected) {
            setSelImg(null)
            setBox(null)
            return
        }
        const w = wrap.getBoundingClientRect()
        const r = img.getBoundingClientRect()
        setSelImg(img)
        setBox({ top: r.top - w.top, left: r.left - w.left, width: r.width, height: r.height })
    }

    function setImgWidth(img: HTMLImageElement, percent: number) {
        img.style.width = `${Math.min(100, Math.max(5, Math.round(percent)))}%`
        img.style.height = 'auto'
        measure(img)
        handleInput()
    }

    function startDrag(e: React.PointerEvent<HTMLDivElement>) {
        const img = selImg
        const area = ref.current
        if (!img || !area) return
        e.preventDefault()
        const startX = e.clientX
        const startWidth = img.getBoundingClientRect().width
        const areaWidth = area.clientWidth - 2 * 14 || area.clientWidth
        function onMove(ev: PointerEvent) {
            const next = startWidth + (ev.clientX - startX)
            setImgWidth(img!, (next / areaWidth) * 100)
        }
        function onUp() {
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointerup', onUp)
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
    }

    function removeSelectedImage() {
        if (!selImg) return
        selImg.remove()
        setSelImg(null)
        setBox(null)
        handleInput()
    }

    function openImagePicker() {
        const sel = window.getSelection()
        const el = ref.current
        if (el && sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
            savedRange.current = sel.getRangeAt(0).cloneRange()
        } else {
            savedRange.current = null
        }
        imageInputRef.current?.click()
    }

    async function handleImageChosen(file: File | undefined) {
        if (imageInputRef.current) imageInputRef.current.value = ''
        if (!file) return
        setUploading(true)
        try {
            const formData = new FormData()
            formData.append('image', file)
            const res = await fetch('/api/upload', { method: 'POST', body: formData })
            const data = await res.json()
            if (!res.ok) {
                notify(data.error || 'Failed to upload image', 'error')
                return
            }
            const el = ref.current
            if (!el) return
            el.focus()
            const sel = window.getSelection()
            if (sel) {
                sel.removeAllRanges()
                if (savedRange.current) {
                    sel.addRange(savedRange.current)
                } else {
                    const r = document.createRange()
                    r.selectNodeContents(el)
                    r.collapse(false)
                    sel.addRange(r)
                }
            }
            document.execCommand('insertImage', false, data.url)
            handleInput()
            notify('Image uploaded successfully')
        } catch {
            notify('Network error. Please try again.', 'error')
        } finally {
            setUploading(false)
        }
    }

    // Keep the editable area in sync with outside changes (form reset, source mode)
    useEffect(() => {
        const el = ref.current
        if (el && el.innerHTML !== value) el.innerHTML = value
    }, [value, source])

    function exec(command: 'bold' | 'italic' | 'underline') {
        ref.current?.focus()
        document.execCommand(command)
        handleInput()
    }

    function handleInput() {
        const el = ref.current
        if (!el) return
        if (el.textContent === '' && !el.querySelector('img')) el.innerHTML = ''
        onChange(el.innerHTML)
        if (selImg) measure(selImg)
    }

    function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
        e.preventDefault()
        const text = e.clipboardData.getData('text/plain')
        document.execCommand('insertText', false, multiline ? text : text.replace(/\s*\n\s*/g, ' '))
    }

    const buttons: { cmd: 'bold' | 'italic' | 'underline'; label: string; title: string; cls: string }[] = [
        { cmd: 'bold', label: 'B', title: 'Bold (Ctrl+B)', cls: 'fmt-b' },
        { cmd: 'italic', label: 'I', title: 'Italic (Ctrl+I)', cls: 'fmt-i' },
        { cmd: 'underline', label: 'U', title: 'Underline (Ctrl+U)', cls: 'fmt-u' },
    ]

    return (
        <div className="rich-editor" ref={wrapRef}>
            <div className="format-toolbar" role="toolbar" aria-label="Text formatting">
                {buttons.map((b) => (
                    <button
                        key={b.cmd}
                        type="button"
                        className={`format-btn ${b.cls}`}
                        title={b.title}
                        aria-label={b.title}
                        disabled={source}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => exec(b.cmd)}
                    >
                        {b.label}
                    </button>
                ))}
                {allowImage && (
                    <>
                        <button
                            type="button"
                            className="format-btn fmt-image"
                            title="Insert image"
                            aria-label="Insert image"
                            disabled={source || uploading}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={openImagePicker}
                        >
                            {uploading ? (
                                '…'
                            ) : (
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="1.8" /><path d="m21 15-5-5L5 21" /></svg>
                            )}
                        </button>
                        <input
                            ref={imageInputRef}
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={(e) => handleImageChosen(e.target.files?.[0])}
                        />
                    </>
                )}
                <button
                    type="button"
                    className={`format-btn fmt-code${source ? ' active' : ''}`}
                    title="Edit HTML source"
                    aria-label="Edit HTML source"
                    aria-pressed={source}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setSource(!source)}
                >
                    {'</>'}
                </button>
            </div>
            {source ? (
                <textarea
                    className="rich-editor-source"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    spellCheck={false}
                />
            ) : (
                <div
                    ref={ref}
                    className={`rich-editor-area${multiline ? ' multiline' : ''}`}
                    contentEditable
                    suppressContentEditableWarning
                    role="textbox"
                    aria-multiline={!!multiline}
                    data-placeholder={placeholder}
                    onInput={handleInput}
                    onPaste={handlePaste}
                    onFocus={() => {
                        try { document.execCommand('enableObjectResizing', false, 'false') } catch { }
                    }}
                    onClick={(e) => {
                        const t = e.target as HTMLElement
                        measure(t.tagName === 'IMG' ? (t as HTMLImageElement) : null)
                    }}
                    onScroll={() => measure(null)}
                    onKeyDown={(e) => {
                        if (!multiline && e.key === 'Enter') e.preventDefault()
                    }}
                />
            )}
            {!source && selImg && box && (
                <>
                    <div
                        className="img-resize-box"
                        style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
                    >
                        <div className="img-resize-handle" onPointerDown={startDrag} title="Drag to resize" />
                    </div>
                    <div
                        className="img-resize-bar"
                        style={{ top: Math.max(box.top - 38, 2), left: box.left }}
                        onMouseDown={(e) => e.preventDefault()}
                    >
                        {[25, 50, 75, 100].map((pct) => (
                            <button key={pct} type="button" onClick={() => setImgWidth(selImg, pct)}>
                                {pct}%
                            </button>
                        ))}
                        <button type="button" className="img-remove" onClick={removeSelectedImage} title="Remove image">
                            Remove
                        </button>
                    </div>
                </>
            )}
        </div>
    )
}

function AddFaqForm({
    categories,
    onAdded,
    onCancel,
}: {
    categories: string[]
    onAdded: () => void
    onCancel: () => void
}) {
    const [category, setCategory] = useState(categories[0] ?? 'Other')
    const [customCategory, setCustomCategory] = useState('')
    const [question, setQuestion] = useState('')
    const [answer, setAnswer] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    async function handleSubmit(e: FormEvent) {
        e.preventDefault()
        setError('')
        setSuccess('')
        if (isBlankHtml(question) || isBlankHtml(answer)) {
            setError('Question and answer are required')
            notify('Question and answer are required', 'error')
            return
        }
        setLoading(true)

        const finalCategory = category === 'Other' && customCategory ? customCategory : category

        const formData = new FormData()
        formData.append('category', finalCategory)
        formData.append('question', question)
        formData.append('answer', answer)
        try {
            const res = await fetch('/api/faqs', { method: 'POST', body: formData })
            const data = await res.json()
            if (res.ok) {
                setSuccess('FAQ added successfully!')
                notify('FAQ added successfully')
                setQuestion('')
                setAnswer('')
                setCustomCategory('')
                onAdded()
                setTimeout(() => setSuccess(''), 3000)
            } else {
                setError(data.error || 'Failed to add FAQ')
                notify(data.error || 'Failed to add FAQ', 'error')
            }
        } catch {
            setError('Network error. Please try again.')
            notify('Network error. Please try again.', 'error')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="admin-form">
            <div className="admin-form-heading">
                <div>
                    <span className="admin-eyebrow">New entry</span>
                    <h2>Add a FAQ</h2>
                    <p>Write a clear question and answer for your visitors.</p>
                </div>
                <button type="button" className="btn-cancel" onClick={onCancel}>
                    Close
                </button>
            </div>
            {error && <div className="error-msg">{error}</div>}
            {success && <div className="success-msg">{success}</div>}
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <label>Category</label>
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                        {categories.map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                        <option value="Other">Other</option>
                    </select>
                </div>
                {category === 'Other' && (
                    <div className="form-group">
                        <label>Custom Category Name</label>
                        <input
                            type="text"
                            value={customCategory}
                            onChange={(e) => setCustomCategory(e.target.value)}
                            placeholder="Enter custom category"
                        />
                    </div>
                )}
                <div className="form-group">
                    <label>Question *</label>
                    <RichEditor value={question} onChange={setQuestion} placeholder="Enter the FAQ question" />
                </div>
                <div className="form-group">
                    <label>Answer * (HTML supported)</label>
                    <RichEditor multiline allowImage value={answer} onChange={setAnswer} placeholder="Enter the answer" />
                </div>
                <div className="admin-form-actions">
                    <button type="submit" className="btn-add" disabled={loading}>
                        {loading ? 'Adding...' : 'Save FAQ'}
                    </button>
                    <button type="button" className="btn-cancel" onClick={onCancel} disabled={loading}>
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    )
}

function EditFaqForm({
    faq,
    categories,
    onUpdated,
    onCancel,
}: {
    faq: FAQ
    categories: string[]
    onUpdated: () => void
    onCancel: () => void
}) {
    const [category, setCategory] = useState(
        categories.includes(faq.category) ? faq.category : 'Other'
    )
    const [customCategory, setCustomCategory] = useState(
        categories.includes(faq.category) ? '' : faq.category
    )
    const [question, setQuestion] = useState(faq.question)
    const [answer, setAnswer] = useState(faq.answer)
    const [image, setImage] = useState<File | null>(null)
    const [deleteImage, setDeleteImage] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    async function handleSubmit(e: FormEvent) {
        e.preventDefault()
        setError('')
        if (isBlankHtml(question) || isBlankHtml(answer)) {
            setError('Question and answer are required')
            notify('Question and answer are required', 'error')
            return
        }
        setLoading(true)

        const finalCategory = category === 'Other' && customCategory ? customCategory : category

        const formData = new FormData()
        formData.append('category', finalCategory)
        formData.append('question', question)
        formData.append('answer', answer)
        formData.append('deleteImage', deleteImage ? 'true' : 'false')
        if (image) formData.append('image', image)

        try {
            const res = await fetch(`/api/faqs/${faq.id}`, { method: 'PUT', body: formData })
            const data = await res.json()
            if (res.ok) {
                notify('FAQ updated successfully')
                onUpdated()
            } else {
                setError(data.error || 'Failed to update FAQ')
                notify(data.error || 'Failed to update FAQ', 'error')
            }
        } catch {
            setError('Network error. Please try again.')
            notify('Network error. Please try again.', 'error')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="edit-form-panel">
            {error && <div className="error-msg">{error}</div>}
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <label>Category</label>
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                        {categories.map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                        <option value="Other">Other</option>
                    </select>
                </div>
                {category === 'Other' && (
                    <div className="form-group">
                        <label>Custom Category Name</label>
                        <input
                            type="text"
                            value={customCategory}
                            onChange={(e) => setCustomCategory(e.target.value)}
                            placeholder="Enter custom category"
                        />
                    </div>
                )}
                <div className="form-group">
                    <label>Question *</label>
                    <RichEditor value={question} onChange={setQuestion} placeholder="Enter the FAQ question" />
                </div>
                <div className="form-group">
                    <label>Answer * (HTML supported)</label>
                    <RichEditor multiline allowImage value={answer} onChange={setAnswer} placeholder="Enter the answer" />
                </div>
                {faq.imageUrl && (
                    <div className="form-group">
                        <label>Current Image</label>
                        <div style={{ marginTop: '0.5rem' }}>
                            <img src={faq.imageUrl} alt="Current" style={{ maxHeight: '100px', borderRadius: '6px' }} />
                        </div>
                        <div className="checkbox-row">
                            <input
                                type="checkbox"
                                id={`del-img-${faq.id}`}
                                checked={deleteImage}
                                onChange={(e) => setDeleteImage(e.target.checked)}
                            />
                            <label htmlFor={`del-img-${faq.id}`}>Delete current image</label>
                        </div>
                    </div>
                )}
                <div className="form-group">
                    <label>New Image (optional)</label>
                    <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setImage(e.target.files?.[0] || null)}
                    />
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <button type="submit" className="btn-edit" disabled={loading}>
                        {loading ? 'Saving...' : 'Update FAQ'}
                    </button>
                    <button type="button" className="btn-cancel" onClick={onCancel}>
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    )
}

function FaqBox({
    faq,
    categories,
    onDeleted,
    onUpdated,
}: {
    faq: FAQ
    categories: string[]
    onDeleted: () => void
    onUpdated: () => void
}) {
    const [editing, setEditing] = useState(false)
    const [deleting, setDeleting] = useState(false)

    async function handleDelete() {
        if (!confirm('Are you sure you want to delete this FAQ?')) return
        setDeleting(true)
        try {
            const res = await fetch(`/api/faqs/${faq.id}`, { method: 'DELETE' })
            if (res.ok) {
                notify('FAQ deleted successfully')
                onDeleted()
            } else {
                notify('Failed to delete FAQ', 'error')
            }
        } catch {
            notify('Network error', 'error')
        } finally {
            setDeleting(false)
        }
    }

    return (
        <div className={`faq-box${editing ? ' is-editing' : ''}`}>
            <div className="faq-box-row">
                <div
                    className="faq-box-question"
                    title={faq.question.replace(/<[^>]*>/g, '')}
                    dangerouslySetInnerHTML={{ __html: faq.question }}
                />
                <div className="faq-box-actions">
                    <button
                        type="button"
                        className={`icon-btn icon-btn-edit${editing ? ' active' : ''}`}
                        onClick={() => setEditing(!editing)}
                        aria-label={editing ? 'Close edit' : 'Edit FAQ'}
                        title={editing ? 'Close edit' : 'Edit'}
                    >
                        <IconEdit />
                    </button>
                    <button
                        type="button"
                        className="icon-btn icon-btn-delete"
                        onClick={handleDelete}
                        disabled={deleting}
                        aria-label="Delete FAQ"
                        title={deleting ? 'Deleting...' : 'Delete'}
                    >
                        <IconTrash />
                    </button>
                </div>
            </div>

            {editing && (
                <EditFaqForm
                    faq={faq}
                    categories={categories}
                    onUpdated={() => {
                        setEditing(false)
                        onUpdated()
                    }}
                    onCancel={() => setEditing(false)}
                />
            )}
        </div>
    )
}

function CategoryManager({
    categories,
    onChanged,
}: {
    categories: Category[]
    onChanged: () => void
}) {
    const [name, setName] = useState('')
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [editingId, setEditingId] = useState<number | null>(null)
    const [editName, setEditName] = useState('')
    const [editSaving, setEditSaving] = useState(false)

    async function handleRename(e: FormEvent) {
        e.preventDefault()
        if (editingId === null) return
        setError('')
        setEditSaving(true)
        try {
            const res = await fetch(`/api/categories/${editingId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: editName }),
            })
            const data = await res.json()
            if (res.ok) {
                setEditingId(null)
                notify('Category updated successfully')
                onChanged()
            } else {
                setError(data.error || 'Failed to update category')
                notify(data.error || 'Failed to update category', 'error')
            }
        } catch {
            setError('Network error. Please try again.')
            notify('Network error. Please try again.', 'error')
        } finally {
            setEditSaving(false)
        }
    }

    async function handleAdd(e: FormEvent) {
        e.preventDefault()
        setError('')
        setSaving(true)
        try {
            const res = await fetch('/api/categories', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name }),
            })
            const data = await res.json()
            if (res.ok) {
                setName('')
                notify('Category added successfully')
                onChanged()
            } else {
                setError(data.error || 'Failed to add category')
                notify(data.error || 'Failed to add category', 'error')
            }
        } catch {
            setError('Network error. Please try again.')
            notify('Network error. Please try again.', 'error')
        } finally {
            setSaving(false)
        }
    }

    async function handleDelete(cat: Category) {
        if (cat.id === null) return
        if (!confirm(`Delete category "${cat.name}"?`)) return
        try {
            const res = await fetch(`/api/categories/${cat.id}`, { method: 'DELETE' })
            if (res.ok) {
                notify('Category deleted successfully')
                onChanged()
            } else {
                const data = await res.json()
                notify(data.error || 'Failed to delete category', 'error')
            }
        } catch {
            notify('Network error', 'error')
        }
    }

    return (
        <div className="category-manager">
            <form className="category-add admin-form" onSubmit={handleAdd}>
                <div className="form-group">
                    <label>New category</label>
                    <div className="category-add-row">
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Enter category name"
                            required
                        />
                        <button type="submit" className="btn-add" disabled={saving}>
                            {saving ? 'Adding...' : 'Add category'}
                        </button>
                    </div>
                </div>
                {error && <div className="error-msg">{error}</div>}
            </form>

            {error && editingId !== null && <div className="error-msg">{error}</div>}
            <div className="faq-management-list">
                {categories.map((cat) => (
                    <div className={`faq-box${editingId !== null && editingId === cat.id ? ' is-editing' : ''}`} key={cat.name}>
                        {editingId !== null && editingId === cat.id ? (
                            <form className="faq-box-row category-edit-row" onSubmit={handleRename}>
                                <input
                                    type="text"
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    required
                                    autoFocus
                                />
                                <button type="submit" className="btn-edit" disabled={editSaving}>
                                    {editSaving ? 'Saving...' : 'Save'}
                                </button>
                                <button type="button" className="btn-cancel" onClick={() => setEditingId(null)}>
                                    Cancel
                                </button>
                            </form>
                        ) : (
                            <div className="faq-box-row">
                                <div className="faq-box-question" title={cat.name}>{cat.name}</div>
                                <span className="category-count">
                                    {cat.count} {cat.count === 1 ? 'FAQ' : 'FAQs'}
                                </span>
                                {cat.id !== null && (
                                    <div className="faq-box-actions">
                                        <button
                                            type="button"
                                            className="icon-btn icon-btn-edit"
                                            onClick={() => { setError(''); setEditingId(cat.id); setEditName(cat.name) }}
                                            aria-label={`Edit ${cat.name}`}
                                            title="Edit"
                                        >
                                            <IconEdit />
                                        </button>
                                        <button
                                            type="button"
                                            className="icon-btn icon-btn-delete"
                                            onClick={() => handleDelete(cat)}
                                            aria-label={`Delete ${cat.name}`}
                                            title="Delete"
                                        >
                                            <IconTrash />
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    )
}

export default function AdminPanelClient() {
    const router = useRouter()
    const [faqs, setFaqs] = useState<FAQ[]>([])
    const [loading, setLoading] = useState(true)
    const [loggingOut, setLoggingOut] = useState(false)
    const [activeSection, setActiveSection] = useState<'manage' | 'add' | 'categories'>('manage')
    const [categories, setCategories] = useState<Category[]>([])
    const categoryNames = categories.map((c) => c.name)
    const [search, setSearch] = useState('')
    const [activeCategory, setActiveCategory] = useState('all')
    const [collapsed, setCollapsed] = useState<string[]>([])
    const stripHtml = (h: string) => h.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')
    const allGroups = (() => {
        const order = [...categoryNames]
        for (const f of faqs) if (!order.includes(f.category)) order.push(f.category)
        return order
            .map((name) => ({ name, items: faqs.filter((f) => f.category === name) }))
            .filter((g) => g.items.length > 0)
    })()
    const query = search.trim().toLowerCase()
    const faqGroups = allGroups
        .filter((g) => activeCategory === 'all' || g.name === activeCategory)
        .map((g) => ({
            name: g.name,
            items: query
                ? g.items.filter((f) =>
                      stripHtml(`${f.question} ${f.answer}`).toLowerCase().includes(query)
                  )
                : g.items,
        }))
        .filter((g) => g.items.length > 0)
    const visibleCount = faqGroups.reduce((n, g) => n + g.items.length, 0)
    const isGroupCollapsed = (name: string) => !query && collapsed.includes(name)
    function toggleGroup(name: string) {
        setCollapsed((c) => (c.includes(name) ? c.filter((x) => x !== name) : [...c, name]))
    }

    async function loadFaqs() {
        try {
            const res = await fetch('/api/faqs')
            const data = await res.json()
            setFaqs(data)
        } catch {
            console.error('Failed to load FAQs')
        } finally {
            setLoading(false)
        }
    }

    async function loadCategories() {
        try {
            const res = await fetch('/api/categories')
            const data = await res.json()
            if (Array.isArray(data)) setCategories(data)
        } catch {
            console.error('Failed to load categories')
        }
    }

    useEffect(() => {
        loadFaqs()
        loadCategories()
    }, [])

    async function handleLogout() {
        setLoggingOut(true)
        await fetch('/api/auth/logout', { method: 'POST' })
        router.push('/faq-admin/login')
        router.refresh()
    }

    return (
        <div className="admin-panel-body">
            <Toaster />
            <aside className="admin-sidebar">
                <div className="admin-sidebar-brand">
                    <span className="admin-brand-logo">
                        <Image
                            src="/lakshyawhitelogo.png"
                            alt="Lakshya ACCA"
                            width={240}
                            height={63}
                            priority
                        />
                    </span>
                    <span className="admin-sidebar-brand-copy">
                        <strong>FAQ Admin</strong>
                        <small>Content workspace</small>
                    </span>
                </div>

                <p className="admin-sidebar-label">WORKSPACE</p>
                <nav className="admin-sidebar-nav" aria-label="FAQ administration">
                    <button
                        type="button"
                        className={`admin-sidebar-link${activeSection === 'add' ? ' active' : ''}`}
                        onClick={() => setActiveSection('add')}
                        aria-current={activeSection === 'add' ? 'page' : undefined}
                    >
                        <span className="admin-nav-glyph" aria-hidden="true"><IconPlus /></span>
                        <span>Add FAQ</span>
                    </button>
                    <button
                        type="button"
                        className={`admin-sidebar-link${activeSection === 'manage' ? ' active' : ''}`}
                        onClick={() => setActiveSection('manage')}
                        aria-current={activeSection === 'manage' ? 'page' : undefined}
                    >
                        <span className="admin-nav-glyph" aria-hidden="true"><IconList /></span>
                        <span>Manage FAQs</span>
                        <span className="admin-nav-count">{faqs.length}</span>
                    </button>
                    <button
                        type="button"
                        className={`admin-sidebar-link${activeSection === 'categories' ? ' active' : ''}`}
                        onClick={() => setActiveSection('categories')}
                        aria-current={activeSection === 'categories' ? 'page' : undefined}
                    >
                        <span className="admin-nav-glyph" aria-hidden="true"><IconTag /></span>
                        <span>FAQ Category</span>
                        <span className="admin-nav-count">{categories.length}</span>
                    </button>
                </nav>

                <div className="admin-sidebar-footer">
                    <div className="admin-sidebar-user">
                        <span className="admin-user-mark">A</span>
                        <span>
                            <strong>Administrator</strong>
                            <small>FAQ management</small>
                        </span>
                    </div>
                    <button className="btn-logout" onClick={handleLogout} disabled={loggingOut}>
                        {loggingOut ? 'Logging out...' : 'Logout'}
                    </button>
                </div>
            </aside>

            <main className="admin-main">
                <div className="admin-main-header">
                    <div>
                        <p className="admin-breadcrumb">
                            FAQ Admin <span>/</span> {activeSection === 'manage' ? 'Manage FAQs' : activeSection === 'add' ? 'Add FAQ' : 'FAQ Category'}
                        </p>
                        <h1>{activeSection === 'manage' ? 'Manage FAQs' : activeSection === 'add' ? 'Add a FAQ' : 'FAQ Categories'}</h1>
                        <p className="admin-main-description">
                            {activeSection === 'manage'
                                ? 'Review, edit, or remove FAQ entries.'
                                : activeSection === 'add'
                                    ? 'Create a new answer for your visitors.'
                                    : 'Manage the categories available in the FAQ form.'}
                        </p>
                    </div>
                    {activeSection === 'manage' && (
                        <span className="faq-count">
                            {loading ? 'Loading' : `${faqs.length} ${faqs.length === 1 ? 'FAQ' : 'FAQs'}`}
                        </span>
                    )}
                </div>

                {activeSection === 'categories' ? (
                    <section className="faq-management-section" aria-label="FAQ categories">
                        <CategoryManager categories={categories} onChanged={loadCategories} />
                    </section>
                ) : activeSection === 'add' ? (
                    <section className="admin-form-section" aria-label="Add a FAQ">
                        <AddFaqForm categories={categoryNames} onAdded={async () => { await loadFaqs(); await loadCategories(); setActiveSection('manage') }} onCancel={() => setActiveSection('manage')} />
                    </section>
                ) : (
                    <section className="faq-management-section" aria-label="Manage FAQs">
                        {loading && (
                            <p className="no-faqs">Loading FAQs...</p>
                        )}

                        {!loading && faqs.length === 0 && (
                            <div className="no-faqs">
                                <h3>No FAQs yet</h3>
                                <p>Add your first FAQ to get started.</p>
                                <button type="button" className="btn-add" onClick={() => setActiveSection('add')}>
                                    Add your first FAQ
                                </button>
                            </div>
                        )}

                        {!loading && faqs.length > 0 && (
                            <>
                                <div className="faq-toolbar">
                                    <div className="faq-search">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
                                        <input
                                            type="text"
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            placeholder="Search questions or answers..."
                                            aria-label="Search FAQs"
                                        />
                                        {search && (
                                            <button type="button" className="faq-search-clear" onClick={() => setSearch('')} aria-label="Clear search">×</button>
                                        )}
                                    </div>
                                    <div className="faq-toolbar-actions">
                                        <button type="button" className="faq-link-btn" onClick={() => setCollapsed([])}>Expand all</button>
                                        <button type="button" className="faq-link-btn" onClick={() => setCollapsed(allGroups.map((g) => g.name))}>Collapse all</button>
                                    </div>
                                </div>

                                <div className="faq-chips" role="tablist" aria-label="Filter by category">
                                    <button
                                        type="button"
                                        className={`faq-chip${activeCategory === 'all' ? ' active' : ''}`}
                                        onClick={() => setActiveCategory('all')}
                                    >
                                        All <span>{faqs.length}</span>
                                    </button>
                                    {allGroups.map((g) => (
                                        <button
                                            type="button"
                                            key={g.name}
                                            className={`faq-chip${activeCategory === g.name ? ' active' : ''}`}
                                            onClick={() => setActiveCategory(g.name)}
                                        >
                                            {g.name} <span>{g.items.length}</span>
                                        </button>
                                    ))}
                                </div>

                                {query && (
                                    <p className="faq-result-note">
                                        {visibleCount} {visibleCount === 1 ? 'result' : 'results'} for &ldquo;{search.trim()}&rdquo;
                                    </p>
                                )}

                                {faqGroups.length === 0 ? (
                                    <div className="no-faqs">
                                        <h3>No matching FAQs</h3>
                                        <p>Try a different search or category.</p>
                                    </div>
                                ) : (
                                    <div className="faq-category-groups">
                                        {faqGroups.map((group) => {
                                            const closed = isGroupCollapsed(group.name)
                                            return (
                                                <div className="faq-category-group" key={group.name}>
                                                    <button
                                                        type="button"
                                                        className={`faq-category-heading${closed ? ' closed' : ''}`}
                                                        onClick={() => toggleGroup(group.name)}
                                                        aria-expanded={!closed}
                                                    >
                                                        <span className="faq-category-name">{group.name}</span>
                                                        <span className="faq-category-meta">
                                                            <span className="category-count">
                                                                {group.items.length} {group.items.length === 1 ? 'FAQ' : 'FAQs'}
                                                            </span>
                                                            <svg className="faq-category-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                                                        </span>
                                                    </button>
                                                    {!closed && (
                                                        <div className="faq-management-list">
                                                            {group.items.map((faq) => (
                                                                <FaqBox
                                                                    key={faq.id}
                                                                    faq={faq}
                                                                    categories={categoryNames}
                                                                    onDeleted={loadFaqs}
                                                                    onUpdated={loadFaqs}
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                )}
            </main>
        </div>
    )
}
