from rest_framework import permissions


class IsPetOwner(permissions.BasePermission):
    """Allow access only to the owner of the pet or pet photo."""

    def has_object_permission(self, request, view, obj):
        owner = getattr(obj, 'owner', None)
        if owner is None and hasattr(obj, 'pet'):
            owner = obj.pet.owner
        return owner == request.user
