import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const DEFAULTS = [
    'Registration Process and Steps',
    'Payment and Fee-Related Queries',
    'Document Requirements & Format',
]

// GET all categories with FAQ counts (public)
export async function GET() {
    try {
        const grouped = await prisma.fAQ.groupBy({ by: ['category'], _count: { _all: true } })
        const counts = new Map(grouped.map((g) => [g.category, g._count._all]))

        let rows: { id: number | null; name: string }[] = []
        try {
            rows = await prisma.category.findMany({ orderBy: { id: 'asc' } })
        } catch {
            // Category table not migrated yet: fall back to defaults
            rows = DEFAULTS.map((name) => ({ id: null, name }))
        }

        const names = new Set(rows.map((r) => r.name))
        // Include categories already used by existing FAQs
        for (const name of counts.keys()) {
            if (!names.has(name)) rows.push({ id: null, name })
        }

        return NextResponse.json(
            rows.map((r) => ({ id: r.id, name: r.name, count: counts.get(r.name) ?? 0 }))
        )
    } catch (error) {
        console.error('Error fetching categories:', error)
        return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 })
    }
}

// POST create category (admin only)
export async function POST(request: NextRequest) {
    const authError = await requireAuth(request)
    if (authError) return authError

    try {
        const body = await request.json()
        const name = String(body?.name ?? '').trim()
        if (!name) {
            return NextResponse.json({ error: 'Category name is required' }, { status: 400 })
        }
        const existing = await prisma.category.findUnique({ where: { name } })
        if (existing) {
            return NextResponse.json({ error: 'Category already exists' }, { status: 409 })
        }
        const category = await prisma.category.create({ data: { name } })
        return NextResponse.json(category, { status: 201 })
    } catch (error) {
        console.error('Error creating category:', error)
        return NextResponse.json({ error: 'Failed to create category' }, { status: 500 })
    }
}
