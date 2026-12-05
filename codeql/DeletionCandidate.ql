/**
 * @name Dynamic property deletion candidate
 * @description Finds delete expressions and Reflect.deleteProperty calls for manual adapter review.
 * @kind problem
 * @problem.severity warning
 * @precision medium
 * @id js/dynamic-prototype-deletion-candidate
 * @tags security
 *       external/cwe/cwe-1321
 */

import javascript

predicate deletionCandidate(Expr operation, Expr key) {
  exists(DeleteExpr deletion, PropAccess access |
    operation = deletion and
    access = deletion.getOperand() and
    key = access.getPropertyNameExpr()
  )
  or
  exists(CallExpr call |
    operation = call and
    call.getCallee().(PropAccess).getQualifiedName() = "Reflect.deleteProperty" and
    key = call.getArgument(1)
  )
}

from Expr operation, Expr key
where deletionCandidate(operation, key)
select operation, "Dynamic property deletion in function '" + operation.getEnclosingFunction().getName() + "' with key $@; review whether caller input can reach its key or object path.", key, "here"
