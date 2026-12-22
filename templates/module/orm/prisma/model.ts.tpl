model {{modulePascal}} {
  id        String    @id @default(cuid())
{{prismaFields}}
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?
{{prismaIndexes}}
  @@map("{{moduleKebab}}")
}
