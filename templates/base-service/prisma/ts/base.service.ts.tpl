import { MESSAGES } from '@constants'
import {
  CreateExtraConfig,
  DeleteExtraConfig,
  FindAllExtraConfig,
  ReadOneExtraConfig,
  UpdateExtraConfig
} from '@contracts'
import { ActionToTakeIf } from '@types'

import { AppError, logger } from '@utils'

type PrismaDelegate = {
  findMany: (args: Record<string, unknown>) => Promise<unknown[]>
  findFirst: (args: Record<string, unknown>) => Promise<unknown | null>
  create: (args: Record<string, unknown>) => Promise<unknown>
  update: (args: Record<string, unknown>) => Promise<unknown>
  delete: (args: Record<string, unknown>) => Promise<unknown>
  deleteMany: (args: Record<string, unknown>) => Promise<unknown>
  count: (args: Record<string, unknown>) => Promise<number>
  updateMany: (args: Record<string, unknown>) => Promise<unknown>
}

export class BaseService<TCreate extends object = Record<string, unknown>> {
  constructor(
    private readonly delegate: PrismaDelegate,
    private readonly modelName: string
  ) {}

  private withSoftDelete(
    where: Record<string, unknown> = {},
    includeDeleted?: boolean
  ) {
    if (includeDeleted) return where
    return { ...where, deletedAt: null }
  }

  async findAll(
    where: Record<string, unknown> = {},
    extraConfig: FindAllExtraConfig = {}
  ) {
    const {
      orderBy = { createdAt: 'desc' },
      limit = 10,
      page = 1,
      include,
      select,
      includeDeleted = false
    } = extraConfig

    const softWhere = this.withSoftDelete(where, includeDeleted)
    const results = await this.delegate.findMany({
      where: softWhere,
      orderBy,
      take: limit,
      skip: (page - 1) * limit,
      ...(include ? { include } : {}),
      ...(select ? { select } : {})
    })
    const totalResults = await this.count(where, { includeDeleted })

    return {
      results,
      page,
      limit,
      totalResults,
      totalPages: Math.ceil(totalResults / limit)
    }
  }

  async readOne(
    where: Record<string, unknown>,
    extraConfig: ReadOneExtraConfig = {}
  ) {
    logger.info('Filter', { where })

    const {
      throwErrorIf = ActionToTakeIf.NothingToDo,
      include,
      select,
      orderBy = { createdAt: 'desc' },
      includeDeleted = false
    } = extraConfig

    const result = await this.delegate.findFirst({
      where: this.withSoftDelete(where, includeDeleted),
      orderBy,
      ...(include ? { include } : {}),
      ...(select ? { select } : {})
    })

    if (throwErrorIf === ActionToTakeIf.NotFound && !result) {
      throw new AppError(MESSAGES.notFound(this.modelName), 404)
    }
    if (throwErrorIf === ActionToTakeIf.Found && result) {
      throw new AppError(MESSAGES.alreadyExists(this.modelName), 400)
    }

    return result
  }

  async count(
    where: Record<string, unknown> = {},
    extraConfig: { includeDeleted?: boolean } = {}
  ) {
    return this.delegate.count({
      where: this.withSoftDelete(where, extraConfig.includeDeleted)
    })
  }

  async create(data: TCreate, extraConfig: CreateExtraConfig = {}) {
    return this.delegate.create({
      data,
      ...(extraConfig.include ? { include: extraConfig.include } : {})
    })
  }

  async update(
    where: Record<string, unknown>,
    data: Partial<TCreate>,
    extraConfig: UpdateExtraConfig = {}
  ) {
    const existing = await this.readOne(where, {
      includeDeleted: extraConfig.includeDeleted,
      throwErrorIf: ActionToTakeIf.NotFound
    })

    return this.delegate.update({
      where: { id: (existing as { id: string }).id },
      data,
      ...(extraConfig.include ? { include: extraConfig.include } : {})
    })
  }

  async delete(
    where: Record<string, unknown>,
    extraConfig: DeleteExtraConfig = {}
  ) {
    const existing = await this.readOne(where, {
      includeDeleted: extraConfig.includeDeleted,
      throwErrorIf: ActionToTakeIf.NotFound
    })

    return this.delegate.update({
      where: { id: (existing as { id: string }).id },
      data: { deletedAt: new Date() }
    })
  }

  async hardDelete(
    where: Record<string, unknown>,
    extraConfig: DeleteExtraConfig = {}
  ) {
    const existing = await this.readOne(where, {
      includeDeleted: true,
      throwErrorIf: ActionToTakeIf.NotFound
    })
    return this.delegate.delete({
      where: { id: (existing as { id: string }).id }
    })
  }

  async deleteAll(
    where: Record<string, unknown>,
    extraConfig: DeleteExtraConfig = {}
  ) {
    const results = await this.delegate.findMany({
      where: this.withSoftDelete(where, extraConfig.includeDeleted)
    })
    await this.delegate.updateMany({
      where: this.withSoftDelete(where, extraConfig.includeDeleted),
      data: { deletedAt: new Date() }
    })
    return results
  }
}
