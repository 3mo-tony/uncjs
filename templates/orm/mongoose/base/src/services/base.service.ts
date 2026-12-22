import { MESSAGES } from '@constants'
import {
  CreateExtraConfig,
  DeleteExtraConfig,
  FindAllExtraConfig,
  ReadOneExtraConfig,
  UpdateExtraConfig
} from '@contracts'
import { ActionToTakeIf, ListQuery } from '@types'
import { Model, PopulateOptions, QueryFilter, UpdateQuery } from 'mongoose'

import { AppError, logger } from '@utils'

export class BaseService<TDocument extends { deletedAt?: Date | null }, TCreate extends object> {
  constructor(
    private readonly model: Model<TDocument>,
    private readonly modelName: string,
    /** Records that can be requested with ?include= */
    private readonly relations: Record<string, PopulateOptions> = {}
  ) {}

  withRelations(include: string[] = []) {
    return { populateFields: include.map((name) => this.relations[name]!) }
  }

  /** One page of records, for a query that was checked by a list schema. */
  async list({ page, limit, sort, include, ...filter }: ListQuery) {
    const direction = sort.startsWith('-') ? -1 : 1
    return this.findAll(filter as QueryFilter<TDocument>, {
      page,
      limit,
      // The id keeps the order stable when values are equal.
      sort: { [sort.replace('-', '')]: direction, _id: direction },
      ...this.withRelations(include)
    })
  }

  private withSoftDelete(
    filter: QueryFilter<TDocument>,
    includeDeleted?: boolean
  ): QueryFilter<TDocument> {
    if (includeDeleted) return filter
    return { ...filter, deletedAt: null } as QueryFilter<TDocument>
  }

  async findAll(
    filter: QueryFilter<TDocument>,
    extraConfig: FindAllExtraConfig = {}
  ) {
    const {
      sort = { createdAt: -1 },
      limit = 10,
      page = 1,
      populateFields = [],
      select,
      includeDeleted = false
    } = extraConfig

    const softFilter = this.withSoftDelete(filter, includeDeleted)
    let query = this.model
      .find(softFilter)
      .sort(sort)
      .limit(limit)
      .skip((page - 1) * limit)
      .populate(populateFields)

    if (select) {
      query = query.select(select) as typeof query
    }

    const results = await query.exec()
    const totalResults = await this.count(filter, { includeDeleted })

    return {
      results,
      page,
      limit,
      totalResults,
      totalPages: Math.ceil(totalResults / limit)
    }
  }

  async readOne(
    filter: QueryFilter<TDocument>,
    extraConfig: ReadOneExtraConfig = {}
  ) {
    logger.info('Filter', { filter })

    const {
      throwErrorIf = ActionToTakeIf.NothingToDo,
      populateFields = [],
      sort = { createdAt: -1 },
      select,
      includeDeleted = false,
      session = null
    } = extraConfig

    let query = this.model
      .findOne(this.withSoftDelete(filter, includeDeleted))
      .sort(sort)
      .populate(populateFields)
      .session(session as never)

    if (select) {
      query = query.select(select) as typeof query
    }

    const result = await query.exec()

    if (throwErrorIf === ActionToTakeIf.NotFound && !result) {
      throw new AppError(MESSAGES.notFound(this.modelName), 404)
    }
    if (throwErrorIf === ActionToTakeIf.Found && result) {
      throw new AppError(MESSAGES.alreadyExists(this.modelName), 400)
    }

    return result
  }

  async count(
    filter: QueryFilter<TDocument>,
    extraConfig: { includeDeleted?: boolean } = {}
  ): Promise<number> {
    return this.model.countDocuments(
      this.withSoftDelete(filter, extraConfig.includeDeleted)
    )
  }

  async create(item: TCreate, _extraConfig: CreateExtraConfig = {}) {
    return this.model.create(item)
  }

  async update(
    filter: QueryFilter<TDocument>,
    item: Partial<TCreate>,
    extraConfig: UpdateExtraConfig = {}
  ) {
    const document = await this.model.findOneAndUpdate(
      this.withSoftDelete(filter, extraConfig.includeDeleted),
      item as UpdateQuery<TDocument>,
      {
        returnDocument: 'after',
        runValidators: true,
        session: extraConfig.session as never
      }
    )

    if (
      !document ||
      extraConfig.throwErrorIf === ActionToTakeIf.NotFound
    ) {
      if (!document) {
        throw new AppError(MESSAGES.notFound(this.modelName), 404)
      }
    }

    return document
  }

  async delete(
    filter: QueryFilter<TDocument>,
    extraConfig: DeleteExtraConfig = {}
  ): Promise<void> {
    await this.model.findOneAndUpdate(
      this.withSoftDelete(filter, extraConfig.includeDeleted),
      { deletedAt: new Date() } as never,
      { session: extraConfig.session as never }
    )
  }

  async hardDelete(
    filter: QueryFilter<TDocument>,
    _extraConfig?: DeleteExtraConfig
  ): Promise<void> {
    await this.model.deleteOne(filter)
  }

  async deleteAll(
    filter: QueryFilter<TDocument>,
    extraConfig: DeleteExtraConfig = {}
  ) {
    const results = await this.model.find(
      this.withSoftDelete(filter, extraConfig.includeDeleted)
    )
    await this.model.updateMany(filter, { deletedAt: new Date() } as never)
    return results
  }
}
