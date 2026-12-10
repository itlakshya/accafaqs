import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'

export const dynamic = 'force-dynamic'

const MAX_SIZE = 5 * 1024 * 1024 // 5 MB

// POST upload an image for use inside an answer (admin only)
export async function POST(request: NextRequest) {
    const authError = await requireAuth(request)
    if (authError) return authError

    try {
        const formData = await request.formData()
        const file = formData.get('image') as File | null

        if (!file || file.size === 0) {
            return NextResponse.json({ error: 'No image provided' }, { status: 400 })
        }
        if (!file.type.startsWith('image/')) {
            return NextResponse.json({ error: 'Only image files are allowed' }, { status: 400 })
        }
        if (file.size > MAX_SIZE) {
            return NextResponse.json({ error: 'Image must be 5 MB or smaller' }, { status: 400 })
        }

        const buffer = Buffer.from(await file.arrayBuffer())
        const uploadDir = path.join(process.cwd(), 'public', 'uploads')
        await mkdir(uploadDir, { recursive: true })
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const filename = `${Date.now()}-${safeName}`
        await writeFile(path.join(uploadDir, filename), buffer)

        return NextResponse.json({ url: `/uploads/${filename}` }, { status: 201 })
    } catch (error) {
        console.error('Error uploading image:', error)
        return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 })
    }
}
