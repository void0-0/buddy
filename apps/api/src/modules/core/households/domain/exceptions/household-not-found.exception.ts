import { NotFoundDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The household of the route does not exist. */
export class HouseholdNotFoundException extends NotFoundDomainException {
    constructor() {
        super(undefined, "The household does not exist");
    }
}
