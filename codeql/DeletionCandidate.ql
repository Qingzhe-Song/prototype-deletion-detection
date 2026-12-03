/**
 * @name Dynamic property deletion candidate
 * @description Finds dynamic delete sites for manual adapter review.
 * @kind problem
 * @problem.severity warning
 * @precision medium
 * @id js/dynamic-prototype-deletion-candidate
 * @tags security
 *       external/cwe/cwe-1321
 */

import javascript

from DeleteExpr deletion, PropAccess access, Expr key
where access = deletion.getOperand() and key = access.getPropertyNameExpr()
select deletion, "Dynamic property deletion in function '" + deletion.getEnclosingFunction().getName() + "' with key $@; review whether caller input can reach its key or object path.", key, "here"
