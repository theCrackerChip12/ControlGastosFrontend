export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
}) {
  if (totalItems === 0) return null;

  return (
    <div className="pagination" role="navigation" aria-label="Paginación de resultados">
      <span>
        Mostrando <strong>{startIndex + 1}</strong>–<strong>{endIndex}</strong> de{" "}
        <strong>{totalItems}</strong> registros
      </span>

      <div className="row-wrap">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          Anterior
        </button>
        <span>
          Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong>
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}
