import { MESSAGES } from '@constants'
import {
  CreateExtraConfig,
  DeleteExtraConfig,
  FindAllExtraConfig,
  ReadOneExtraConfig,
  UpdateExtraConfig
} from '@contracts'
import { ActionToTakeIf, ListQuery } from '@types'
import {
  Attributes,
  Filterable,
  IncludeOptions,
  Model,
  ModelStatic,
  WhereOptions
} from 'sequelize'

import { AppError, logger } from '@utils'

export class BaseService<T extends Model, TCreate extends object> {
  constructor(
    private readonly model: ModelStatic<T>,
    private readonly modelName: string,
    /** Records that can be requested with ?include= */
    private readonly relations: Record<string, IncludeOptions> = {}
  ) {}

  withRelations(include: string[] = []) {
    return { populateFields: include.map((name) => this.relations[name]!) }
  }

  /** One page of records, for a query that was checked by a list schema. */
  async list({ page, limit, sort, include, ...filter }: ListQuery) {
    const direction = sort.startsWith('-') ? 'DESC' : 'ASC'
    return this.findAll(
      { where: filter as WhereOptions<Attributes<T>> },
      {
        page,
        limit,
        // The id keeps the order stable when values are equal.
        sort: [
          [sort.replace('-', ''), direction],
          ['id', direction]
        ],
        ...this.withRelations(include)
      }
    )
  }

  async findAll(
    filter: Filterable<Attributes<T>>,
    extraConfig: FindAllExtraConfig = {}
  ) {
    const { sort = [], limit = 10, page = 1, populateFields = [] } = extraConfig
    const results = await this.model.findAll({
      where: {
        ...filter.where
      },
      include: populateFields,
      order: sort,
      limit,
      offset: (page - 1) * limit
    })

    const totalResults = await this.count(filter)
    return {
      results,
      page,
      limit,
      totalResults,
      totalPages: Math.ceil(totalResults / limit)
    }
  }

  async readOne(
    filter: Filterable<Attributes<T>>,
    extraConfig: ReadOneExtraConfig = {}
  ): Promise<T | null> {
    logger.info('Filter', { filter })

    const {
      throwErrorIf = ActionToTakeIf.NothingToDo,
      populateFields = [],
      sort = [['createdAt', 'DESC']],
      transaction = undefined
    } = extraConfig

    const result = await this.model.findOne({
      where: filter.where,
      order: sort,
      include: populateFields,
      transaction
    })

    if (throwErrorIf === ActionToTakeIf.NotFound && !result) {
      throw new AppError(MESSAGES.notFound(this.modelName), 404)
    }
    if (throwErrorIf === ActionToTakeIf.Found && result) {
      throw new AppError(MESSAGES.alreadyExists(this.modelName), 400)
    }
    return result
  }

  async count(filter: Filterable<Attributes<T>>): Promise<number> {
    const whereClause = 'where' in filter ? filter.where : filter.where
    return this.model.count({
      where: whereClause as WhereOptions<Attributes<T>>
    })
  }

  async create(item: TCreate, extraConfig: CreateExtraConfig = {}) {
    return this.model.create(item as Attributes<T>, {
      transaction: extraConfig.transaction
    })
  }

  async update(
    filter: Filterable<Attributes<T>>,
    item: Partial<Attributes<T>>,
    extraConfig: UpdateExtraConfig = {}
  ) {
    let document = await this.model.findOne({
      where: filter.where,
      transaction: extraConfig.transaction
    })

    if (!document) {
      throw new AppError(MESSAGES.notFound(this.modelName), 404)
    }

    await this.model.update(item, {
      where: {
        ...filter.where
      },
      transaction: extraConfig.transaction,
      individualHooks: true
    })

    document = await this.model.findOne({
      where: filter.where,
      transaction: extraConfig.transaction
    })

    if (
      extraConfig?.throwErrorIf === ActionToTakeIf.NotFound &&
      !document
    ) {
      throw new AppError(MESSAGES.notFound(this.modelName), 404)
    }

    return document!
  }

  async delete(
    filter: Filterable<Attributes<T>>,
    extraConfig?: DeleteExtraConfig
  ): Promise<void> {
    await this.model.destroy({
      where: filter.where,
      transaction: extraConfig?.transaction,
      individualHooks: true
    })
  }

  async deleteAll(
    filter: Filterable<Attributes<T>>,
    extraConfig?: DeleteExtraConfig
  ) {
    const results = await this.model.findAll({
      where: filter.where,
      transaction: extraConfig?.transaction
    })

    await this.model.destroy({
      where: filter.where,
      transaction: extraConfig?.transaction
    })

    return results
  }
}
