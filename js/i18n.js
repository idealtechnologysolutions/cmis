/* Language and wording.
   CMIS.tr(text)   — Spanish when the language is ES (full coverage for the portal, kiosk, order status,
                     order details, sign-in and the shared screen furniture; other screens fall back to English).
   CMIS.word(text) — plain wording for customer roles (no "system lot", "FEFO", "UOM"). */
(function () {
  const CMIS = window.CMIS;
  const ES = {
    // shell, sign-in, help
    'Site': 'Sitio', 'Help': 'Ayuda', 'Help for this screen': 'Ayuda de esta pantalla', 'Show tips on every screen': 'Mostrar consejos en cada pantalla', 'Report a problem': 'Reportar un problema', 'About this prototype': 'Acerca de este prototipo', 'Demo · switch person': 'Demo · cambiar de persona', 'Sign out': 'Cerrar sesión', 'My work': 'Mi trabajo', 'Open scanner app': 'Abrir app del escáner', 'What is this screen?': '¿Qué es esta pantalla?', 'Got it': 'Entendido',
    'Welcome to CMIS': 'Bienvenido a CMIS', 'Good morning': 'Buenos días', 'Good afternoon': 'Buenas tardes', 'Good evening': 'Buenas noches', '1 · Your site': '1 · Su sitio', 'people': 'personas', 'Sign in with Microsoft': 'Iniciar sesión con Microsoft', 'as': 'como',
    'Choose your site, then sign in with your company Microsoft account. Your role on each site is set by your manager.': 'Elija su sitio y luego inicie sesión con su cuenta Microsoft de la empresa. Su rol en cada sitio lo asigna su gerente.',
    'Close': 'Cerrar', 'Cancel': 'Cancelar', 'Save': 'Guardar', 'Send': 'Enviar', 'Confirm': 'Confirmar', 'Submit': 'Enviar', 'Save draft': 'Guardar borrador', 'Reject': 'Rechazar', 'Reject and return': 'Rechazar y devolver', 'Open': 'Abrir', 'Review': 'Revisar', 'Add line': 'Agregar línea', 'Reorder': 'Volver a pedir', 'Cancel order': 'Cancelar pedido', 'Return': 'Devolver', 'Start picking': 'Iniciar surtido', 'Confirm shipment': 'Confirmar envío', 'Approve · Tier 1': 'Aprobar · Nivel 1', 'Approve · Tier 2': 'Aprobar · Nivel 2', 'Mark all read': 'Marcar todo como leído', 'New order': 'Nuevo pedido',
    // tables
    'Search': 'Buscar', 'Views': 'Vistas', 'Columns': 'Columnas', 'Export': 'Exportar', 'Default view': 'Vista predeterminada', 'Save current view…': 'Guardar vista actual…', 'Print': 'Imprimir', 'rows': 'filas', 'of': 'de', 'Page': 'Página', 'selected': 'seleccionadas', 'all': 'todos', 'Nothing to show': 'Nada que mostrar', 'Sorted by': 'Ordenado por', 'Save view': 'Guardar vista', 'View name': 'Nombre de la vista', 'Who can use it': 'Quién puede usarla',
    // portal
    'Ordering for': 'Pedido para', 'cost center': 'centro de costos', 'Order': 'Pedido', 'Order items': 'Pedir', 'Search items, part numbers, lots, bins, orders — or scan a label': 'Buscar artículos, números de parte, lotes, pedidos — o escanee una etiqueta', 'My orders': 'Mis pedidos', 'Catalog & access': 'Catálogo y acceso', 'Search item or your part number': 'Buscar artículo o su número de parte', 'In stock': 'En existencia', 'Backorder': 'Pendiente', 'Requisition': 'Requisición', 'Tap + on an item to add it.': 'Toque + en un artículo para agregarlo.', 'Total': 'Total', 'Submit requisition': 'Enviar requisición', 'Goes to Supervisor 1 for approval': 'Va al Supervisor 1 para aprobación', 'Created': 'Creado', 'Department': 'Departamento', 'Items': 'Artículos', 'Value': 'Valor', 'Status': 'Estado', 'Approved items per department': 'Artículos aprobados por departamento', 'Reports customer roles can open': 'Reportes que pueden abrir los roles del cliente',
    // order status / orders
    'Open ': 'Abiertos', 'Closed': 'Cerrados', 'All': 'Todos', 'PO': 'OC', 'Item': 'Artículo', 'Vendor': 'Proveedor', 'Ordered': 'Pedido', 'Due': 'Vence', 'Qty': 'Cant.', 'Received': 'Recibido', 'Needed by': 'Necesario para', 'Requester': 'Solicitante', 'Cost center': 'Centro de costos', 'Type': 'Tipo', 'Unit': 'Unidad', 'Unit price': 'Precio unitario', 'Extended': 'Importe', 'Picked': 'Surtido', 'Available to order': 'Disponible para pedir', 'Order value': 'Valor del pedido', 'Approval timeline': 'Línea de aprobación', 'Order on behalf of': 'Pedido a nombre de', 'Needed by date': 'Fecha requerida',
    'Draft': 'Borrador', 'Backordered': 'Pendiente (backorder)', 'Waiting · Tier 1': 'En espera · Nivel 1', 'Waiting · Tier 2': 'En espera · Nivel 2', 'Released': 'Liberado', 'Picking': 'En surtido', 'Shipped': 'Enviado', 'Cancelled': 'Cancelado', 'Partial': 'Parcial', 'Complete': 'Completo', 'Void': 'Anulado', 'Stale': 'Atrasado',
    'Submitted': 'Enviado', 'Supervisor 1 approved': 'Aprobado por Supervisor 1', 'Supervisor 2 approved': 'Aprobado por Supervisor 2', 'Released to warehouse': 'Liberado al almacén', 'Rejected and returned': 'Rechazado y devuelto', 'Pick list created': 'Lista de surtido creada', 'Waiting on Supervisor 1': 'En espera del Supervisor 1', 'Waiting on Supervisor 2': 'En espera del Supervisor 2', 'Draft — not submitted yet': 'Borrador — aún no enviado',
    'Comment (required, sent to the requester)': 'Comentario (obligatorio, se envía al solicitante)',
    // misc labels
    'Lot number': 'Número de lote', 'Supplier lot': 'Lote del proveedor', 'Expires': 'Caduca', 'On order': 'En pedido', 'Being picked': 'En surtido', 'On hand': 'En existencia', 'Available': 'Disponible', 'Warehouse': 'Almacén', 'Bin': 'Ubicación', 'Description': 'Descripción', 'Category': 'Categoría', 'Inbox': 'Bandeja', 'Alert rules': 'Reglas de alerta', 'Open in Power BI': 'Abrir en Power BI',
  };
  const DESC_ES = {
    portal: 'Lo que ven los usuarios del cliente y del kiosco: pedir del catálogo de su departamento, dar seguimiento y volver a pedir requisiciones anteriores.',
    status: 'Todas las órdenes de compra de esta planta, abiertas o cerradas, en vivo desde el ERP.',
    outbound: 'Pedidos del cliente con aprobación, surtido y envío; el centro de costos se guarda en cada pedido.',
    approvals: 'Decisiones que esperan por usted en este sitio.',
    dashboard: 'Lo que requiere atención hoy en este sitio.',
    inbox: 'Mensajes para su rol y las reglas de alerta que los crean.',
    reports: 'Reportes estándar, reportes personalizados y envíos programados, con exportación a Excel, PDF y CSV.',
  };
  const PLAIN = {
    'System lot': 'Lot number', 'Mfr lot': 'Supplier lot', 'Std UOM': 'Unit', 'UOM': 'Unit', 'On open pick': 'Being picked', 'On PO': 'On order', 'Available': 'Available to order', 'Mfr expiry': 'Supplier expiry', 'Customer expiry': 'Expires', 'Unit': 'Unit price', 'Lot': 'Lot number',
  };
  const CUSTOMER = ['Requester', 'Customer Kiosk', 'Supervisor · Tier 1', 'Supervisor · Tier 2', 'Report Viewer'];
  CMIS.plain = () => CUSTOMER.includes(CMIS.Q.roleAt());
  CMIS.word = (t) => (typeof t === 'string' && CMIS.plain() && PLAIN[t]) || t;
  CMIS.tr = (t) => {
    if (typeof t !== 'string' || CMIS.S.nav.lang !== 'es') return t;
    return ES[t] || ES[t.trim()] || t;
  };
  CMIS.label = (t) => CMIS.tr(CMIS.word(t));
  CMIS.trDesc = (k, d) => (CMIS.S.nav.lang === 'es' && DESC_ES[k]) || d;
})();
