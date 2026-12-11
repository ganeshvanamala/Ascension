function isVisitorRoute() {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '')
  return Boolean(path && path !== 'ganeshvanamala')
}

export function RealmReturnLink() {
  if (!isVisitorRoute()) return null
  return <a className="realm-return-link" href="/?realm=return">
    <span aria-hidden="true">◈</span> Back to your realm
  </a>
}
