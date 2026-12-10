import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// PUT rename category (admin only) - FAQs using the old name are moved to the new one
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const authError = await requireAuth(request)
    if (authError) return authError

    try {
        const { id } = await params
        const categoryId = parseInt(id)
        const body = await request.json()
        const name = String(body?.name ?? '').trim()
        if (!name) {
            return NextResponse.json({ error: 'Category name is required' }, { status: 400 })
        }
        const category = await prisma.category.findUnique({ where: { id: categoryId } })
        if (!category) {
            return NextResponse.json({ error: 'Category not found' }, { status: 404 })
        }
        if (name === category.name) {
            return NextResponse.json(category)
        }
        const duplicate = await prisma.category.findUnique({ where: { name } })
        if (duplicate) {
            return NextResponse.json({ error: 'Category already exists' }, { status: 409 })
        }
        const [updated] = await prisma.$transaction([
            prisma.category.update({ where: { id: categoryId }, data: { name } }),
            prisma.fAQ.updateMany({ where: { category: category.name }, data: { category: name } }),
        ])
        return NextResponse.json(updated)
    } catch (error) {
        console.error('Error updating category:', error)
        return NextResponse.json({ error: 'Failed to update category' }, { status: 500 })
    }
}

// DELETE category (admin only) - blocked while FAQs still use it
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const authError = await requireAuth(request)
    if (authError) return authError

    try {
        const { id } = await params
        const categoryId = parseInt(id)
        const category = await prisma.category.findUnique({ where: { id: categoryId } })
        if (!category) {
            return NextResponse.json({ error: 'Category not found' }, { status: 404 })
        }
        const inUse = await prisma.fAQ.count({ where: { category: category.name } })
        if (inUse > 0) {
            return NextResponse.json(
                { error: `Cannot delete: ${inUse} FAQ(s) use this category` },
                { status: 400 }
            )
        }
        await prisma.category.delete({ where: { id: categoryId } })
        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Error deleting category:', error)
        return NextResponse.json({ error: 'Failed to delete category' }, { status: 500 })
    }
}
