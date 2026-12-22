const CDN = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.36.0'

export const docsPage = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API docs</title>
    <link rel="stylesheet" href="${CDN}/swagger-ui.css" crossorigin="anonymous"
      integrity="sha384-z/AtSaOHGn5MJ5auAHXUypohywlIWLBZo1jeGmhdpVIbCnFhxAH92cwdV41oyINc" />
  </head>
  <body>
    <div id="docs"></div>
    <script src="${CDN}/swagger-ui-bundle.js" crossorigin="anonymous"
      integrity="sha384-fUpRgC19yPykTqzdrUbdAg8NTiu16NEKf9U12J+IJWCg8/1mEI8f2+PEIz60Wyd+"></script>
    <script>
      SwaggerUIBundle({ url: '/docs/openapi.json', dom_id: '#docs' })
    </script>
  </body>
</html>
`
