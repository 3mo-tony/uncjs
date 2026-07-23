const { Global, Module } = require('@nestjs/common')
const { PrismaService } = require('./prisma.service')

const PrismaModule = Global()(
  Module({
    providers: [PrismaService],
    exports: [PrismaService]
  })(class PrismaModule {})
)

module.exports = { PrismaModule }
