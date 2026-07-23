from rest_framework.generics import GenericAPIView
from rest_framework.response import Response
from rest_framework import status, permissions
from django.db import transaction
from .models import User, College
from .serializers import CollegeAdminLoginSerializer

class CollegeAdminLoginView(GenericAPIView):
    """Dedicated login endpoint for college administrators only"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        """Handle college admin login with username + password"""
        serializer = CollegeAdminLoginSerializer(data=request.data, context={'request': request})
        
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        # Authenticate user
        user = serializer.validated_data['user']
        
        if not user:
            return Response({'detail': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)
        
        # Check if user is college admin
        if user.role != User.ROLE_ADMIN:
            return Response({'detail': 'This login is for college admins only.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Generate tokens
        tokens = user.tokens()
        
        response_data = {
            'message': 'College admin login successful.',
            'access': str(tokens['access']),
            'refresh': str(tokens['refresh']),
            'user': {
                'id': user.id,
                'username': user.username,
                'role': user.role,
            }
        }
        
        return Response(response_data, status=status.HTTP_200_OK)
