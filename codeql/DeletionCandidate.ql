/**
 * @name Property deletion candidate
 * @description Finds delete expressions and Reflect.deleteProperty calls for manual adapter review.
 * @kind problem
 * @problem.severity warning
 * @precision medium
 * @id js/dynamic-prototype-deletion-candidate
 * @tags security
 *       external/cwe/cwe-1321
 */

import javascript

// Pair each candidate with its key expression for the report location.
predicate deletionCandidate(Expr operation, Expr key) {
  // Match property operands so local bindings fall outside the query.
  exists(DeleteExpr deletion, PropAccess access |
    operation = deletion and
    access = deletion.getOperand() and
    key = access.getPropertyNameExpr()
  )
  or
  // The built-in API also represents deletion as an ordinary call expression.
  exists(CallExpr call |
    operation = call and
    call.getCallee().(PropAccess).getQualifiedName() = "Reflect.deleteProperty" and
    key = call.getArgument(1)
  )
}

// Use the operation as the primary location for matching runtime fixtures.
from Expr operation, Expr key
where deletionCandidate(operation, key)
select operation, "Property deletion in function '" + operation.getEnclosingFunction().getName() + "' with key $@; review whether caller input can reach its key or object path.", key, "here"
